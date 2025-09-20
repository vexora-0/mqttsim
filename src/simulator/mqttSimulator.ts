import * as mqtt from 'mqtt';
import { EventEmitter } from 'events';
import { 
  AppConfig, 
  MachineState, 
  StateChangeMessage, 
  DispenserMessage, 
  ParsedRecipe,
  MachineStatus,
  SimulatorMetrics,
  DispenserConfig
} from '../types';
import { Logger } from '../utils/logger';
import { RecipeParser } from '../utils/recipeParser';

export class MqttSimulator extends EventEmitter {
  private client: mqtt.MqttClient | null = null;
  private logger: Logger;
  private config: AppConfig;
  private topics: { input: string; feedback: string };
  private currentState: MachineState = MachineState.IDLE;
  private currentRecipe: ParsedRecipe | undefined = undefined;
  private startTime: Date | undefined = undefined;
  private dispensers: { [key: string]: DispenserConfig };
  private metrics: SimulatorMetrics;
  private startupTime: Date;

  // Timeout handles for state transitions
  private stateTimeouts: NodeJS.Timeout[] = [];

  constructor(config: AppConfig, topics: { input: string; feedback: string }, logger: Logger) {
    super();
    this.config = config;
    this.topics = topics;
    this.logger = logger;
    this.dispensers = { ...config.dispensers };
    this.startupTime = new Date();
    this.metrics = {
      messagesReceived: 0,
      messagesSent: 0,
      errorsSimulated: 0,
      avgResponseTime: 0,
      uptime: 0
    };
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const options: mqtt.IClientOptions = {
        clientId: this.config.mqtt.clientId,
        keepalive: this.config.mqtt.keepAlive,
        clean: this.config.mqtt.cleanSession,
        username: this.config.mqtt.username || undefined,
        password: this.config.mqtt.password || undefined,
      };

      this.logger.info(`Connecting to MQTT broker: ${this.config.mqtt.broker}`);
      
      this.client = mqtt.connect(this.config.mqtt.broker, options);

      this.client.on('connect', () => {
        this.logger.info('Connected to MQTT broker successfully');
        this.subscribeToTopics();
        resolve();
      });

      this.client.on('error', (error) => {
        this.logger.error('MQTT connection error:', error);
        reject(error);
      });

      this.client.on('message', (topic, message) => {
        this.handleIncomingMessage(topic, message.toString());
      });

      this.client.on('close', () => {
        this.logger.warn('MQTT connection closed');
      });

      this.client.on('reconnect', () => {
        this.logger.info('Reconnecting to MQTT broker...');
      });
    });
  }

  private subscribeToTopics(): void {
    if (!this.client) return;

    this.client.subscribe(this.topics.input, { qos: this.config.mqtt.qos }, (error) => {
      if (error) {
        this.logger.error(`Failed to subscribe to input topic: ${this.topics.input}`, error);
      } else {
        this.logger.info(`Subscribed to input topic: ${this.topics.input}`);
      }
    });
  }

  private handleIncomingMessage(topic: string, message: string): void {
    this.metrics.messagesReceived++;
    this.logger.info(`Received message on ${topic}:`, { message });

    // Simulate error conditions
    if (this.shouldSimulateError()) {
      this.logger.warn('Simulating message processing error');
      this.metrics.errorsSimulated++;
      return;
    }

    const messageStartTime = Date.now();

    try {
      if (topic === this.topics.input) {
        this.processInputMessage(message);
      }
    } catch (error) {
      this.logger.error('Error processing message:', error);
    } finally {
      // Update response time metrics
      const responseTime = Date.now() - messageStartTime;
      this.updateResponseTimeMetrics(responseTime);
    }
  }

  private processInputMessage(message: string): void {
    const trimmedMessage = message.trim().toLowerCase();

    // Send "check" confirmation immediately for all messages (except timeout)
    if (trimmedMessage !== 'timedout') {
      this.publishMessage('check');
      this.logger.debug('Sent check confirmation for input message');
    }

    // Handle timeout message
    if (trimmedMessage === 'timedout') {
      this.logger.info('Received timeout message - simulating no response');
      return;
    }

    // Handle start_drink command - respond with "got" immediately, then "cup_placed" after 5 seconds
    if (trimmedMessage === 'start_drink') {
      this.logger.info('Received start_drink command - responding with got');
      
      // Immediately send "got" response as plain string
      this.publishMessage('got');
      
      // Update internal state only if we're idle
      if (this.currentState === MachineState.IDLE) {
        this.currentState = MachineState.RECEIVED;
        this.logger.info('State updated to: got');
        
        // After 5 seconds, send cup_placed message
        const cupPlacedTimeout = setTimeout(() => {
          if (this.currentState === MachineState.RECEIVED) {
            this.publishMessage('cup_placed');
            this.currentState = MachineState.CUP_PLACED;
            this.logger.info('Sent cup_placed message after 5 seconds');
          }
        }, 3000);
        
        this.stateTimeouts.push(cupPlacedTimeout);
        
      } else {
        this.logger.warn('Received start_drink while not idle, but still sent got response', { currentState: this.currentState });
        // Still send got even if not idle
      }
      return;
    }

    // Handle recipe string - this is when the actual workflow starts
    if (message.startsWith('r-')) {
      const recipe = RecipeParser.parseRecipeString(message);
      if (recipe) {
        this.logger.info('Received recipe string - starting drink preparation workflow');
        
        // Recipe string should come when we're in CUP_PLACED state (after cup confirmation)
        if (this.currentState === MachineState.CUP_PLACED) {
          this.currentRecipe = recipe;
          this.startTime = new Date();
          this.clearTimeouts();
          
          // Start the 5-second delayed workflow: dispensing -> dispensed -> toppings -> drink_done -> over
          this.startWorkflowSequence();
        } else {
          this.logger.warn('Received recipe string in unexpected state', { 
            currentState: this.currentState,
            expectedState: 'cup_placed',
            message: 'Recipe should be sent after cup_placed confirmation'
          });
        }
      } else {
        this.logger.warn('Failed to parse recipe string:', { message });
      }
      return;
    }

    // Log unhandled messages
    this.logger.warn('Unhandled input message:', { message });
  }



  private startWorkflowSequence(): void {
    this.logger.info('Starting workflow sequence with 5-second intervals');
    
    // Step 1: Wait 5 seconds, then send "dispensing"
    const dispensingTimeout = setTimeout(() => {
      this.publishMessage('dispensing');
      this.currentState = MachineState.DISPENSING;
      this.logger.info('Sent dispensing message');
      
      // Send dispenser messages if recipe exists
      this.handleDispensingPhase();
      
      // Step 2: Wait 5 seconds, then send "dispensed"
      const dispensedTimeout = setTimeout(() => {
        this.publishMessage('dispensed');
        this.logger.info('Sent dispensed message');
        
        // Step 3: Wait 5 seconds, then send "toppings"
        const toppingsTimeout = setTimeout(() => {
          this.publishMessage('toppings');
          this.logger.info('Sent toppings message');
          
          // Step 4: Wait 5 seconds, then send "drink_done"
          const drinkDoneTimeout = setTimeout(() => {
            this.publishMessage('drink_done');
            this.currentState = MachineState.DRINK_READY;
            this.logger.info('Sent drink_done message');
            
            // Step 5: Wait 5 seconds, then send "over"
            const overTimeout = setTimeout(() => {
              this.publishMessage('over');
              this.currentState = MachineState.IDLE;
              this.logger.info('Sent over message - workflow complete');
              
              // Update dispenser levels and send load message
              this.updateDispensersAndSendLoad();
              
            }, 5000);
            
            this.stateTimeouts.push(overTimeout);
          }, 5000);
          
          this.stateTimeouts.push(drinkDoneTimeout);
        }, 5000);
        
        this.stateTimeouts.push(toppingsTimeout);
      }, 5000);
      
      this.stateTimeouts.push(dispensedTimeout);
    }, 5000);
    
    this.stateTimeouts.push(dispensingTimeout);
  }

  private handleDispensingPhase(): void {
    const allIngredients = [
      ...(this.currentRecipe?.ingredients || []),
      ...(this.currentRecipe?.toppings || [])
    ];

    // Send dispenser messages for each ingredient immediately
    allIngredients.forEach((ingredient) => {
      this.sendDispenserMessage(ingredient.dispenserId);
    });

    // Update dispenser levels
    if (this.currentRecipe) {
      this.dispensers = RecipeParser.updateDispenserLevels(this.dispensers, this.currentRecipe);
    }

    this.logger.info(`Dispensing ${allIngredients.length} ingredients`);
  }

  private sendDispenserMessage(dispenserId: number): void {
    // Send plain string message for dispenser
    this.publishMessage(`dispenser_${dispenserId}`);
    this.logger.debug(`Sent dispenser message for dispenser ${dispenserId}`);
  }

  private getIngredientType(name: string): string {
    const lowerName = name.toLowerCase();
    if (lowerName.includes('syrup')) return 'syrup';
    if (lowerName.includes('milk')) return 'dairy';
    if (lowerName.includes('water')) return 'liquid';
    if (lowerName.includes('sugar')) return 'sweetener';
    return 'ingredient';
  }

  private updateDispensersAndSendLoad(): void {
    if (!this.currentRecipe) {
      this.logger.warn('No recipe available for dispenser update');
      return;
    }

    try {
      // Update dispenser levels based on recipe consumption
      this.dispensers = RecipeParser.updateDispenserLevels(this.dispensers, this.currentRecipe);
      
      // Generate and send load message
      const loadMessage = RecipeParser.generateLoadMessage(this.dispensers);
      this.publishMessage(loadMessage);
      this.logger.info('Updated dispenser levels and sent load message', { loadMessage });
      
      // Reset recipe and start time
      this.currentRecipe = undefined;
      this.startTime = undefined;
      
    } catch (error) {
      this.logger.error('Error updating dispensers and sending load message:', error);
    }
  }

  private addRandomDelay(baseDelay: number): number {
    if (!this.config.simulation.enableRandomDelays) {
      return baseDelay;
    }

    const variation = Math.random() * this.config.simulation.maxDelayVariation;
    const sign = Math.random() < 0.5 ? -1 : 1;
    return Math.max(100, baseDelay + (sign * variation));
  }

  private shouldSimulateError(): boolean {
    return Math.random() < this.config.simulation.errorSimulationRate;
  }

  private publishMessage(message: string): void {
    if (!this.client) {
      this.logger.error('Cannot publish message: MQTT client not connected');
      return;
    }

    this.client.publish(this.topics.feedback, message, { qos: this.config.mqtt.qos }, (error) => {
      if (error) {
        this.logger.error('Failed to publish message:', error);
      } else {
        this.metrics.messagesSent++;
        this.logger.debug(`Published to ${this.topics.feedback}:`, { message });
      }
    });
  }

  private clearTimeouts(): void {
    this.stateTimeouts.forEach(timeout => clearTimeout(timeout));
    this.stateTimeouts = [];
  }

  private resetMachine(): void {
    this.currentState = MachineState.IDLE;
    this.currentRecipe = undefined;
    this.startTime = undefined;
    this.clearTimeouts();
  }

  private updateResponseTimeMetrics(responseTime: number): void {
    // Simple moving average calculation
    this.metrics.avgResponseTime = 
      (this.metrics.avgResponseTime * (this.metrics.messagesReceived - 1) + responseTime) / 
      this.metrics.messagesReceived;
  }

  // Public methods for API access
  getStatus(): MachineStatus {
    return {
      state: this.currentState,
      currentRecipe: this.currentRecipe,
      startTime: this.startTime,
      dispensers: this.dispensers,
      uptime: Date.now() - this.startupTime.getTime(),
      messagesProcessed: this.metrics.messagesReceived,
      lastActivity: new Date()
    };
  }

  getMetrics(): SimulatorMetrics {
    return {
      ...this.metrics,
      uptime: Date.now() - this.startupTime.getTime()
    };
  }

  // Manual control methods for testing
  simulateError(): void {
    this.logger.info('Manually triggering error simulation');
    this.metrics.errorsSimulated++;
  }

  simulateTimeout(): void {
    this.logger.info('Manually triggering timeout simulation');
    this.resetMachine();
  }

  reset(): void {
    this.logger.info('Manually resetting machine state');
    this.resetMachine();
    this.dispensers = { ...this.config.dispensers }; // Reset dispenser levels
  }

  disconnect(): void {
    if (this.client) {
      this.clearTimeouts();
      this.client.end();
      this.logger.info('MQTT client disconnected');
    }
  }
}
