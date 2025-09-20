import express, { Request, Response } from 'express';
import cors from 'cors';
import { MqttSimulator } from '../simulator/mqttSimulator';
import { Logger } from '../utils/logger';
import { ApiConfig } from '../types';

export class ApiServer {
  private app: express.Application;
  private simulator: MqttSimulator;
  private logger: Logger;
  private config: ApiConfig;

  constructor(simulator: MqttSimulator, logger: Logger, config: ApiConfig) {
    this.app = express();
    this.simulator = simulator;
    this.logger = logger;
    this.config = config;
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.static('public')); // For serving dashboard files
    
    // Request logging middleware
    this.app.use((req: Request, res: Response, next) => {
      this.logger.debug(`${req.method} ${req.path}`, { 
        query: req.query, 
        body: req.body 
      });
      next();
    });
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    // Get current machine status
    this.app.get('/status', (req: Request, res: Response) => {
      try {
        const status = this.simulator.getStatus();
        res.json(status);
      } catch (error) {
        this.logger.error('Error getting status:', error);
        res.status(500).json({ error: 'Failed to get machine status' });
      }
    });

    // Get performance metrics
    this.app.get('/metrics', (req: Request, res: Response) => {
      try {
        const metrics = this.simulator.getMetrics();
        res.json(metrics);
      } catch (error) {
        this.logger.error('Error getting metrics:', error);
        res.status(500).json({ error: 'Failed to get metrics' });
      }
    });

    // Manual control endpoints
    this.app.post('/simulate/error', (req: Request, res: Response) => {
      try {
        this.simulator.simulateError();
        res.json({ message: 'Error simulation triggered' });
        this.logger.info('Error simulation triggered via API');
      } catch (error) {
        this.logger.error('Error triggering error simulation:', error);
        res.status(500).json({ error: 'Failed to trigger error simulation' });
      }
    });

    this.app.post('/simulate/timeout', (req: Request, res: Response) => {
      try {
        this.simulator.simulateTimeout();
        res.json({ message: 'Timeout simulation triggered' });
        this.logger.info('Timeout simulation triggered via API');
      } catch (error) {
        this.logger.error('Error triggering timeout simulation:', error);
        res.status(500).json({ error: 'Failed to trigger timeout simulation' });
      }
    });

    this.app.post('/reset', (req: Request, res: Response) => {
      try {
        this.simulator.reset();
        res.json({ message: 'Machine reset successfully' });
        this.logger.info('Machine reset triggered via API');
      } catch (error) {
        this.logger.error('Error resetting machine:', error);
        res.status(500).json({ error: 'Failed to reset machine' });
      }
    });

    // Dashboard route
    this.app.get('/', (req: Request, res: Response) => {
      res.send(this.generateDashboardHTML());
    });

    // API documentation
    this.app.get('/api/docs', (req: Request, res: Response) => {
      const docs = {
        title: 'Zoe MQTT Simulator API',
        version: '1.0.0',
        endpoints: [
          {
            method: 'GET',
            path: '/health',
            description: 'Health check endpoint'
          },
          {
            method: 'GET',
            path: '/status',
            description: 'Get current machine status'
          },
          {
            method: 'GET',
            path: '/metrics',
            description: 'Get performance metrics'
          },
          {
            method: 'POST',
            path: '/simulate/error',
            description: 'Trigger error simulation'
          },
          {
            method: 'POST',
            path: '/simulate/timeout',
            description: 'Trigger timeout simulation'
          },
          {
            method: 'POST',
            path: '/reset',
            description: 'Reset machine state'
          }
        ]
      };
      res.json(docs);
    });
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({ 
        error: 'Not found',
        path: req.path,
        method: req.method
      });
    });

    // Global error handler
    this.app.use((error: Error, req: Request, res: Response, next: Function) => {
      this.logger.error('API error:', error);
      res.status(500).json({ 
        error: 'Internal server error',
        message: error.message
      });
    });
  }

  private generateDashboardHTML(): string {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Zoe MQTT Simulator Dashboard</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
            .container { max-width: 1200px; margin: 0 auto; }
            .header { text-align: center; margin-bottom: 30px; }
            .card { background: white; padding: 20px; margin: 10px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
            .status { display: inline-block; padding: 5px 10px; border-radius: 4px; font-weight: bold; }
            .status.idle { background: #e8f5e8; color: #2e7d32; }
            .status.active { background: #fff3e0; color: #f57c00; }
            .status.error { background: #ffebee; color: #c62828; }
            .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; }
            .metric { text-align: center; }
            .metric-value { font-size: 24px; font-weight: bold; color: #1976d2; }
            .metric-label { color: #666; margin-top: 5px; }
            .controls { display: flex; gap: 10px; flex-wrap: wrap; }
            .btn { padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; }
            .btn-primary { background: #1976d2; color: white; }
            .btn-warning { background: #f57c00; color: white; }
            .btn-danger { background: #c62828; color: white; }
            .btn:hover { opacity: 0.8; }
            .log { background: #000; color: #0f0; padding: 15px; border-radius: 4px; font-family: monospace; height: 200px; overflow-y: scroll; }
            .refresh-btn { float: right; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🤖 Zoe MQTT Simulator Dashboard</h1>
                <button class="btn btn-primary refresh-btn" onclick="refreshData()">🔄 Refresh</button>
            </div>
            
            <div class="card">
                <h3>Machine Status</h3>
                <div id="status-display">Loading...</div>
            </div>
            
            <div class="card">
                <h3>Performance Metrics</h3>
                <div id="metrics-display" class="metrics">Loading...</div>
            </div>
            
            <div class="card">
                <h3>Manual Controls</h3>
                <div class="controls">
                    <button class="btn btn-warning" onclick="simulateError()">⚠️ Simulate Error</button>
                    <button class="btn btn-warning" onclick="simulateTimeout()">⏱️ Simulate Timeout</button>
                    <button class="btn btn-danger" onclick="resetMachine()">🔄 Reset Machine</button>
                </div>
            </div>
            
            <div class="card">
                <h3>API Endpoints</h3>
                <ul>
                    <li><code>GET /status</code> - Machine status</li>
                    <li><code>GET /metrics</code> - Performance metrics</li>
                    <li><code>POST /simulate/error</code> - Trigger error</li>
                    <li><code>POST /simulate/timeout</code> - Trigger timeout</li>
                    <li><code>POST /reset</code> - Reset machine</li>
                </ul>
            </div>
        </div>
        
        <script>
            async function fetchStatus() {
                try {
                    const response = await fetch('/status');
                    const status = await response.json();
                    displayStatus(status);
                } catch (error) {
                    document.getElementById('status-display').innerHTML = 'Error loading status';
                }
            }
            
            async function fetchMetrics() {
                try {
                    const response = await fetch('/metrics');
                    const metrics = await response.json();
                    displayMetrics(metrics);
                } catch (error) {
                    document.getElementById('metrics-display').innerHTML = 'Error loading metrics';
                }
            }
            
            function displayStatus(status) {
                const uptime = Math.floor(status.uptime / 1000);
                const statusClass = status.state === 'idle' ? 'idle' : 'active';
                const html = \`
                    <p><strong>State:</strong> <span class="status \${statusClass}">\${status.state}</span></p>
                    <p><strong>Uptime:</strong> \${uptime} seconds</p>
                    <p><strong>Messages Processed:</strong> \${status.messagesProcessed}</p>
                    <p><strong>Current Recipe:</strong> \${status.currentRecipe ? 'Active' : 'None'}</p>
                \`;
                document.getElementById('status-display').innerHTML = html;
            }
            
            function displayMetrics(metrics) {
                const html = \`
                    <div class="metric">
                        <div class="metric-value">\${metrics.messagesReceived}</div>
                        <div class="metric-label">Messages Received</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${metrics.messagesSent}</div>
                        <div class="metric-label">Messages Sent</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${metrics.errorsSimulated}</div>
                        <div class="metric-label">Errors Simulated</div>
                    </div>
                    <div class="metric">
                        <div class="metric-value">\${Math.round(metrics.avgResponseTime)}ms</div>
                        <div class="metric-label">Avg Response Time</div>
                    </div>
                \`;
                document.getElementById('metrics-display').innerHTML = html;
            }
            
            async function simulateError() {
                try {
                    await fetch('/simulate/error', { method: 'POST' });
                    alert('Error simulation triggered!');
                    refreshData();
                } catch (error) {
                    alert('Failed to trigger error simulation');
                }
            }
            
            async function simulateTimeout() {
                try {
                    await fetch('/simulate/timeout', { method: 'POST' });
                    alert('Timeout simulation triggered!');
                    refreshData();
                } catch (error) {
                    alert('Failed to trigger timeout simulation');
                }
            }
            
            async function resetMachine() {
                if (confirm('Are you sure you want to reset the machine?')) {
                    try {
                        await fetch('/reset', { method: 'POST' });
                        alert('Machine reset successfully!');
                        refreshData();
                    } catch (error) {
                        alert('Failed to reset machine');
                    }
                }
            }
            
            function refreshData() {
                fetchStatus();
                fetchMetrics();
            }
            
            // Initial load and auto-refresh
            refreshData();
            setInterval(refreshData, 5000); // Refresh every 5 seconds
        </script>
    </body>
    </html>
    `;
  }

  start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.config.port, () => {
        this.logger.info(`API server started on port ${this.config.port}`);
        this.logger.info(`Dashboard available at: http://localhost:${this.config.port}`);
        resolve();
      });
    });
  }
}
