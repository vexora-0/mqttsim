# 🤖 Zoe MQTT Simulator

A comprehensive MQTT test server that simulates a Zoe vending machine for development and testing purposes. This simulator replicates the complete drink preparation workflow with realistic timing delays and supports all message formats used by the Zoe system.

## 🚀 Features

### Core Functionality
- ✅ Complete drink preparation workflow simulation
- ✅ Recipe string parsing and processing (`r-2-20:14-10:17-200|3-5|3|2`)
- ✅ Realistic state transitions with configurable delays
- ✅ Dispenser level tracking and load message generation
- ✅ Error simulation and timeout handling
- ✅ Auto-reconnection and connection management

### Monitoring & Control
- ✅ Real-time web dashboard
- ✅ REST API for status and metrics
- ✅ Manual control endpoints for testing
- ✅ Comprehensive logging with rotation
- ✅ Performance metrics tracking

### Development Features
- ✅ Docker containerization with compose
- ✅ TypeScript implementation with strict typing
- ✅ Configurable error injection
- ✅ Environment variable overrides
- ✅ Graceful shutdown handling

## 📋 Prerequisites

- Node.js 18+ 
- Access to the Zoe production MQTT broker (credentials included)

## 🛠️ Quick Start

### Local Development & Testing

1. **Install dependencies:**
   ```bash
   cd mqttTestServer
   npm install
   ```

2. **Start the simulator:**
   ```bash
   # Development mode with auto-reload
   npm run dev
   
   # Or production mode
   npm start
   ```

3. **Access the dashboard:**
   Open http://localhost:3001 in your browser

### OnRender Deployment

1. **Connect your repository to OnRender**
2. **Set build command:** `npm install`
3. **Set start command:** `npm start`
4. **Set environment variables** (optional, defaults work):
   - `MACHINE_ID`: Your test machine identifier
   - `LOG_LEVEL`: `info` or `debug`
   - `API_PORT`: Will be set automatically by OnRender

The simulator will automatically connect to the production MQTT broker and be ready for testing!

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MQTT_BROKER` | MQTT broker URL | `wss://jedfe9bd.ala.asia-southeast1.emqxsl.com:8084/mqtt` |
| `MQTT_USERNAME` | MQTT username | `zoe_server` |
| `MQTT_PASSWORD` | MQTT password | `zoe@2025` |
| `MACHINE_ID` | Machine identifier | `test-machine-001` |
| `LOG_LEVEL` | Logging level | `info` |
| `API_PORT` | API server port | `3001` |
| `API_ENABLED` | Enable API server | `true` |
| `ENABLE_RANDOM_DELAYS` | Enable timing variations | `true` |
| `ERROR_SIMULATION_RATE` | Error rate (0-1) | `0.05` |

### Configuration File

Edit `config/default.json` for detailed configuration:

```json
{
  "mqtt": {
    "broker": "wss://jedfe9bd.ala.asia-southeast1.emqxsl.com:8084/mqtt",
    "username": "zoe_server",
    "password": "zoe@2025",
    "clientId": "zoe-simulator",
    "keepAlive": 60,
    "qos": 1
  },
  "machine": {
    "id": "test-machine-001",
    "name": "Test Zoe Machine"
  },
  "simulation": {
    "enableRandomDelays": true,
    "errorSimulationRate": 0.05,
    "baseDelays": {
      "cupDetection": 3000,
      "dispensingStart": 5000,
      "perIngredient": 2500,
      "blending": 10000,
      "finalReady": 4000
    }
  }
}
```

## 📡 MQTT Topics

### Input Topic (Subscribe)
```
zoe/input/{machineId}
```

### Feedback Topic (Publish)
```
zoe/feedback/{machineId}
```

## 🔄 Workflow Simulation

### Drink Preparation Sequence

1. **Input:** `start_drink` or recipe string `r-2-20:14-10:17-200|3-5|3|2`
2. **Response Sequence:**
   ```json
   {"type": "state_change", "state": "got"}
   {"type": "state_change", "state": "cup_placed"}
   {"type": "state_change", "state": "dispensing", "ingredient": {"name": "Chocolate Syrup", "type": "syrup"}}
   {"dispenser_id": 2, "ingredient": {"name": "Chocolate Syrup", "type": "syrup"}}
   {"type": "state_change", "state": "blending"}
   {"type": "state_change", "state": "drink_ready"}
   "drink_done"
   "load|1-450:2-380:3-620:4-290"
   ```

### Message Types

#### State Change Messages
```json
{
  "type": "state_change",
  "state": "dispensing",
  "ingredient": {
    "name": "Chocolate Syrup",
    "type": "syrup"
  }
}
```

#### Dispenser Messages
```json
{
  "dispenser_id": 2,
  "ingredient": {
    "name": "Chocolate Syrup",
    "type": "syrup"
  }
}
```

#### Load Messages (Dispenser Levels)
```
load|1-450:2-380:3-620:4-290
```

## 🌐 REST API

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/status` | Machine status |
| `GET` | `/metrics` | Performance metrics |
| `POST` | `/simulate/error` | Trigger error simulation |
| `POST` | `/simulate/timeout` | Trigger timeout simulation |
| `POST` | `/reset` | Reset machine state |
| `GET` | `/api/docs` | API documentation |

### Example Responses

#### Machine Status
```json
{
  "state": "idle",
  "currentRecipe": null,
  "dispensers": {
    "1": {"name": "Water", "currentLevel": 500, "maxLevel": 1000},
    "2": {"name": "Chocolate Syrup", "currentLevel": 450, "maxLevel": 800}
  },
  "uptime": 1234567,
  "messagesProcessed": 42,
  "lastActivity": "2024-01-15T10:30:00.000Z"
}
```

#### Performance Metrics
```json
{
  "messagesReceived": 156,
  "messagesSent": 312,
  "errorsSimulated": 8,
  "avgResponseTime": 45.2,
  "uptime": 3600000
}
```

## 🧪 Testing Scenarios

### Manual Testing Commands

**Note:** The simulator connects to the production MQTT broker automatically. For manual testing:

```bash
# View simulator logs in the console where you started it
# Or check the OnRender logs if deployed

# Use the web dashboard for manual testing
# Open http://localhost:3001 (or your OnRender URL) and use the "Manual Controls" section

# Test MQTT from your Zoe client application
# The simulator listens on topic: zoe/input/{machine-id}
# And publishes responses to: zoe/feedback/{machine-id}
```

### API Testing

```bash
# Get current status
curl http://localhost:3001/status

# Trigger error simulation
curl -X POST http://localhost:3001/simulate/error

# Reset machine
curl -X POST http://localhost:3001/reset
```

## 📊 Dashboard Features

The web dashboard at `http://localhost:3001` provides:

- **Real-time Status:** Current machine state and recipe
- **Performance Metrics:** Message counts, response times, uptime
- **Manual Controls:** Error/timeout simulation, machine reset
- **API Documentation:** Interactive endpoint reference

## 🔍 Monitoring & Logging

### Log Levels
- `error`: Errors and failures
- `warn`: Warnings and recoverable issues
- `info`: General information and state changes
- `debug`: Detailed debugging information

### Log Locations
- Console output (with colors)
- File: `logs/zoe-simulator.log` (with rotation)

### Health Monitoring
- Health check endpoint: `/health`
- Docker health checks included
- Graceful shutdown on SIGINT/SIGTERM

## 🔒 Security Considerations

### Development Mode (Default)
- Anonymous MQTT connections allowed
- No authentication required
- Suitable for testing and development

### Production Mode
- Enable MQTT authentication in `mosquitto.conf`
- Use TLS/SSL for MQTT connections
- Implement API authentication
- Use environment variables for secrets

## 🚀 OnRender Deployment

### Step-by-Step Deployment

1. **Push to GitHub:** Make sure your code is in a GitHub repository

2. **Create OnRender Service:**
   - Go to [OnRender.com](https://render.com)
   - Click "New" → "Web Service"
   - Connect your GitHub repository
   - Select the `mqttTestServer` directory as the root

3. **Configure Build & Deploy:**
   ```
   Build Command: npm install
   Start Command: npm start
   ```

4. **Environment Variables (Optional):**
   ```
   MACHINE_ID=render-test-machine-001
   LOG_LEVEL=info
   ```

5. **Deploy:** OnRender will automatically deploy and provide you with a URL

### OnRender Benefits
- ✅ Automatic SSL/HTTPS
- ✅ Environment variable support  
- ✅ Automatic deployments from GitHub
- ✅ Built-in logging and monitoring
- ✅ Free tier available

## 🛠️ Development

### Project Structure
```
mqttTestServer/
├── src/
│   ├── api/           # REST API server
│   ├── simulator/     # MQTT simulator logic
│   ├── types.ts       # TypeScript definitions
│   ├── utils/         # Utilities (logger, config, parser)
│   └── index.ts       # Main entry point
├── config/            # Configuration files
├── logs/              # Log output directory (created automatically)
└── README.md          # This file
```

### Available Scripts

```bash
npm run build      # Build TypeScript
npm run start      # Run built application
npm run dev        # Development mode with auto-reload
npm run test       # Run tests (when implemented)
npm run lint       # Lint TypeScript code
npm run clean      # Clean build directory
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support & Troubleshooting

### Common Issues

**MQTT Connection Failed:**
```
Error: connect ECONNREFUSED
```
- Check internet connectivity
- Verify the production MQTT broker is accessible
- Check if WSS connections are blocked by firewall

**API Server Won't Start:**
```
Error: listen EADDRINUSE: address already in use :::3001
```
- Change API_PORT in environment variables
- Stop other services using port 3001
- On OnRender, this should not happen as PORT is managed automatically

### Debug Mode

Enable debug logging:
```bash
# Local development
export LOG_LEVEL=debug
npm run dev

# On OnRender, set environment variable:
LOG_LEVEL=debug
```

### Getting Help

- Check the logs in `logs/zoe-simulator.log` (local) or OnRender logs (deployed)
- Use the web dashboard for real-time monitoring at your URL
- Review configuration in `config/default.json`
- Test connectivity using the web dashboard's manual controls

## 🏷️ Version History

- **v1.0.0** - Initial release with full workflow simulation
- Feature complete with web dashboard and OnRender deployment
- Comprehensive error handling and logging
- Production-ready configuration options

---

**Built with ❤️ for the Zoe Development Team**
