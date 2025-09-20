export interface MachineConfig {
  id: string;
  name: string;
}

export interface MqttConfig {
  broker: string;
  username?: string;
  password?: string;
  clientId: string;
  keepAlive: number;
  qos: 0 | 1 | 2;
  cleanSession: boolean;
}

export interface SimulationConfig {
  enableRandomDelays: boolean;
  errorSimulationRate: number;
  maxDelayVariation: number;
  baseDelays: {
    cupDetection: number;
    dispensingStart: number;
    perIngredient: number;
    blending: number;
    finalReady: number;
  };
}

export interface DispenserConfig {
  name: string;
  currentLevel: number;
  maxLevel: number;
}

export interface ApiConfig {
  port: number;
  enabled: boolean;
}

export interface LoggingConfig {
  level: string;
  logToFile: boolean;
  filename: string;
  maxSize: string;
  maxFiles: number;
}

export interface AppConfig {
  mqtt: MqttConfig;
  machine: MachineConfig;
  simulation: SimulationConfig;
  dispensers: { [key: string]: DispenserConfig };
  api: ApiConfig;
  logging: LoggingConfig;
}

export enum MachineState {
  IDLE = 'idle',
  RECEIVED = 'got',
  CUP_PLACED = 'cup_placed',
  DISPENSING = 'dispensing',
  BLENDING = 'blending',
  ADDING_TOPPINGS = 'adding_toppings',
  DRINK_READY = 'drink_ready',
  COMPLETED = 'completed',
  ERROR = 'error'
}

export interface StateChangeMessage {
  type: 'state_change';
  state: MachineState;
  ingredient?: {
    name: string;
    type: string;
  };
}

export interface DispenserMessage {
  dispenser_id: number;
  ingredient?: {
    name: string;
    type: string;
  };
}

export interface RecipeIngredient {
  dispenserId: number;
  quantity: number;
}

export interface RecipeTopping {
  dispenserId: number;
  quantity: number;
}

export interface ParsedRecipe {
  ingredients: RecipeIngredient[];
  toppings: RecipeTopping[];
  params: string[];
}

export interface MachineStatus {
  state: MachineState;
  currentRecipe?: ParsedRecipe;
  startTime?: Date;
  dispensers: { [key: string]: DispenserConfig };
  uptime: number;
  messagesProcessed: number;
  lastActivity: Date;
}

export interface SimulatorMetrics {
  messagesReceived: number;
  messagesSent: number;
  errorsSimulated: number;
  avgResponseTime: number;
  uptime: number;
}
