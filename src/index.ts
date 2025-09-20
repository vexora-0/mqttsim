import dotenv from 'dotenv';
import { ConfigLoader } from './utils/config';
import { Logger } from './utils/logger';
import { MqttSimulator } from './simulator/mqttSimulator';
import { ApiServer } from './api/apiServer';

// Load environment variables
dotenv.config();

class ZoeMqttSimulator {
  private configLoader: ConfigLoader;
  private logger: Logger;
  private simulator: MqttSimulator | null = null;
  private apiServer: ApiServer | null = null;

  constructor() {
    try {
      // Initialize configuration
      this.configLoader = new ConfigLoader();
      const config = this.configLoader.getConfig();

      // Initialize logger
      this.logger = new Logger(config.logging);

      this.logger.info('=== Zoe MQTT Simulator Starting ===');
      this.logger.info('Configuration loaded successfully', {
        machineId: config.machine.id,
        mqttBroker: config.mqtt.broker,
        apiEnabled: config.api.enabled
      });

      // Initialize components
      const topics = this.configLoader.getMqttTopics();
      this.simulator = new MqttSimulator(config, topics, this.logger);

      if (config.api.enabled) {
        this.apiServer = new ApiServer(this.simulator, this.logger, config.api);
      }

    } catch (error) {
      console.error('Failed to initialize simulator:', error);
      process.exit(1);
    }
  }

  async start(): Promise<void> {
    try {
      if (!this.simulator) {
        throw new Error('Simulator not initialized');
      }

      // Start MQTT simulator
      this.logger.info('Connecting to MQTT broker...');
      await this.simulator.connect();

      // Start API server if enabled
      if (this.apiServer) {
        this.logger.info('Starting API server...');
        await this.apiServer.start();
      }

      this.logger.info('=== Zoe MQTT Simulator Started Successfully ===');
      this.logSystemInfo();

    } catch (error) {
      this.logger.error('Failed to start simulator:', error);
      process.exit(1);
    }
  }

  private logSystemInfo(): void {
    const config = this.configLoader.getConfig();
    const topics = this.configLoader.getMqttTopics();

    this.logger.info('System Information:', {
      machineId: config.machine.id,
      machineName: config.machine.name,
      inputTopic: topics.input,
      feedbackTopic: topics.feedback,
      apiEnabled: config.api.enabled,
      apiPort: config.api.enabled ? config.api.port : 'N/A',
      dashboardUrl: config.api.enabled ? `http://localhost:${config.api.port}` : 'N/A',
      logLevel: config.logging.level,
      randomDelaysEnabled: config.simulation.enableRandomDelays,
      errorSimulationRate: `${(config.simulation.errorSimulationRate * 100).toFixed(1)}%`
    });

    // Log dispenser configuration
    this.logger.info('Dispenser Configuration:', config.dispensers);
  }

  private setupGracefulShutdown(): void {
    const shutdown = (signal: string) => {
      this.logger.info(`Received ${signal}, shutting down gracefully...`);
      
      if (this.simulator) {
        this.simulator.disconnect();
      }

      this.logger.info('Simulator shutdown complete');
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      this.logger.error('Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      this.logger.error('Unhandled Rejection at:', { promise, reason });
      process.exit(1);
    });
  }
}

// Create and start the simulator
const simulator = new ZoeMqttSimulator();

// Setup graceful shutdown
simulator['setupGracefulShutdown']();

// Start the application
simulator.start().catch((error) => {
  console.error('Fatal error starting simulator:', error);
  process.exit(1);
});
