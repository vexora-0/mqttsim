import fs from 'fs';
import path from 'path';
import { AppConfig } from '../types';

export class ConfigLoader {
  private config: AppConfig;

  constructor() {
    this.config = this.loadConfig();
    this.applyEnvironmentOverrides();
  }

  private loadConfig(): AppConfig {
    const configPath = path.join(__dirname, '../../config/default.json');
    
    if (!fs.existsSync(configPath)) {
      throw new Error(`Configuration file not found: ${configPath}`);
    }

    try {
      const configData = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(configData) as AppConfig;
    } catch (error) {
      throw new Error(`Failed to parse configuration file: ${error}`);
    }
  }

  private applyEnvironmentOverrides(): void {
    // MQTT overrides
    if (process.env.MQTT_BROKER) {
      this.config.mqtt.broker = process.env.MQTT_BROKER;
    }
    if (process.env.MQTT_USERNAME) {
      this.config.mqtt.username = process.env.MQTT_USERNAME;
    }
    if (process.env.MQTT_PASSWORD) {
      this.config.mqtt.password = process.env.MQTT_PASSWORD;
    }

    // Machine overrides
    if (process.env.MACHINE_ID) {
      this.config.machine.id = process.env.MACHINE_ID;
    }

    // API overrides
    if (process.env.API_PORT) {
      this.config.api.port = parseInt(process.env.API_PORT, 10);
    }
    // OnRender sets PORT environment variable automatically
    if (process.env.PORT) {
      this.config.api.port = parseInt(process.env.PORT, 10);
    }
    if (process.env.API_ENABLED !== undefined) {
      this.config.api.enabled = process.env.API_ENABLED.toLowerCase() === 'true';
    }

    // Logging overrides
    if (process.env.LOG_LEVEL) {
      this.config.logging.level = process.env.LOG_LEVEL;
    }

    // Simulation overrides
    if (process.env.ENABLE_RANDOM_DELAYS !== undefined) {
      this.config.simulation.enableRandomDelays = 
        process.env.ENABLE_RANDOM_DELAYS.toLowerCase() === 'true';
    }
    if (process.env.ERROR_SIMULATION_RATE) {
      this.config.simulation.errorSimulationRate = 
        parseFloat(process.env.ERROR_SIMULATION_RATE);
    }
    if (process.env.MAX_DELAY_VARIATION) {
      this.config.simulation.maxDelayVariation = 
        parseInt(process.env.MAX_DELAY_VARIATION, 10);
    }
  }

  getConfig(): AppConfig {
    return this.config;
  }

  getMqttTopics() {
    return {
      input: `zoe/${this.config.machine.id}/input`,
      feedback: `zoe/${this.config.machine.id}/feedback`,
    };
  }
}
