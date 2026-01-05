# Geometry Collapse Agent

OpenAI-compatible API powered by Claude Sonnet 4.5 with an agentic loop system for geometric shape generation.

## Features

- **OpenAI-Compatible API**: Implements `/v1/chat/completions` endpoint compatible with OpenAI's chat API
- **Streaming Support**: Real-time Server-Sent Events (SSE) streaming
- **Agentic Loop**: Agent uses internal critique loop for quality refinement
- **Tool-Based Architecture**: Agent delivers responses via explicit tool calls
- **Protected System Prompts**: Internal system prompts cannot be overridden via API
- **Claude Sonnet 4.5**: Powered by Anthropic's latest Claude model
- **TypeScript**: Full type safety and excellent developer experience
- **Beautiful Frontend**: Modern chat interface built with Tailwind CSS

## Architecture

The system uses an agentic loop with internal critique:

### Agent Flow

1. **User sends a prompt** (e.g., "Create a blue circle")
2. **Agent receives the message** and begins internal processing
3. **Internal Loop** (hidden from user):
   - Agent creates geometric shape description
   - Critique agent reviews the work internally
   - If not approved, critique feedback is sent to agent
   - Agent refines based on feedback
   - Loop continues until approved or max iterations
4. **Agent calls `deliver_final_response` tool** with polished output
5. **Final response streamed to user**

### Key Design Principles

- **Internal vs. External**: Agent's thinking process is completely internal
- **Tool-Based Delivery**: Agent must explicitly call a tool to deliver responses
- **System Prompts Protected**: API doesn't accept system prompts from clients
- **Clean User Experience**: Users only see the final, polished output
- **Critique as Guidance**: Critique feedback guides the agent's refinement process

## Prerequisites

- Node.js >= 18.0.0
- Anthropic API key ([Get one here](https://console.anthropic.com/))

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file and fill in your API key:

```bash
cp .env.example .env
```

Edit `.env` and add your Anthropic API key:

```env
ANTHROPIC_API_KEY=your_api_key_here
PORT=3000
NODE_ENV=development
MAX_AGENT_ITERATIONS=5
CORS_ORIGIN=*
LOG_LEVEL=info
```

### 3. Run Development Server

```bash
npm run dev
```

The server will start on `http://localhost:4200` (or the port specified in your `.env`)

### 4. Use the Frontend

Open your browser and go to:
```
http://localhost:4200
```

The frontend provides:
- Beautiful chat interface with Tailwind CSS
- Real-time streaming responses
- Example prompts to get started
- Status indicators
- Responsive design

### 5. Test the API Directly

Using curl:

```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4.5",
    "messages": [
      {"role": "user", "content": "Create a blue circle"}
    ],
    "stream": true
  }'
```

Using the OpenAI Node.js client:

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: 'not-needed', // No API key required for our endpoint
});

const stream = await client.chat.completions.create({
  model: 'claude-sonnet-4.5',
  messages: [
    { role: 'user', content: 'Create a beautiful geometric pattern' }
  ],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || '');
}
```

## Project Structure

```
geometry-collapse-agent-12x2/
├── src/
│   ├── index.ts                    # Express app entry point
│   ├── config/
│   │   ├── env.ts                  # Environment configuration
│   │   ├── prompts.ts              # Agent system prompts
│   │   └── tools.ts                # Agent tool definitions
│   ├── routes/
│   │   └── chat.ts                 # Chat completions endpoint
│   ├── services/
│   │   ├── anthropic.ts            # Claude API wrapper
│   │   ├── formatConverter.ts      # OpenAI ↔ Anthropic conversion
│   │   └── agentLoop.ts            # Agent orchestration with tool use
│   ├── agents/
│   │   └── critique.ts             # Critique agent
│   ├── types/
│   │   ├── openai.ts               # OpenAI types
│   │   └── agent.ts                # Agent types
│   ├── middleware/
│   │   └── errorHandler.ts         # Error handling
│   └── utils/
│       ├── streaming.ts            # SSE utilities
│       └── logger.ts               # Winston logger
├── public/
│   └── index.html                  # Frontend chat interface
├── api/                            # Vercel serverless functions
│   ├── chat.ts                     # Chat endpoint adapter
│   └── health.ts                   # Health check
├── dist/                           # Compiled output
└── vercel.json                     # Vercel configuration
```

## Scripts

```bash
npm run dev         # Run development server with hot reload
npm run build       # Compile TypeScript to JavaScript
npm start           # Run production server
npm run type-check  # Check TypeScript types without building
```

## API Endpoints

### POST `/v1/chat/completions`

OpenAI-compatible chat completions endpoint.

**Request:**

```json
{
  "model": "claude-sonnet-4.5",
  "messages": [
    {"role": "user", "content": "Your prompt here"}
  ],
  "stream": true
}
```

**Response:**

Server-Sent Events stream with agent steps:

```
data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"claude-sonnet-4.5","choices":[{"index":0,"delta":{"role":"assistant"},"finish_reason":null}]}

data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"claude-sonnet-4.5","choices":[{"index":0,"delta":{"content":"[GENERATOR]: thinking..."},"finish_reason":null}]}

data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"claude-sonnet-4.5","choices":[{"index":0,"delta":{"content":"Generated content here..."},"finish_reason":null}]}

data: [DONE]
```

### GET `/health`

Health check endpoint.

**Response:**

```json
{
  "status": "ok",
  "timestamp": "2024-01-04T12:00:00.000Z",
  "environment": "development"
}
```

## Deployment

### Recommended: Railway or Render

Railway and Render are recommended for production deployments because they:
- Have no timeout limits (unlike Vercel's 10s/60s limits)
- Support long-running agent loops
- Provide persistent servers with better streaming support
- Include automatic SSL and custom domains

#### Railway Deployment

1. Create account at [railway.app](https://railway.app)
2. Connect your GitHub repository
3. Add environment variable: `ANTHROPIC_API_KEY`
4. Railway auto-detects Node.js and deploys
5. Get your production URL

#### Render Deployment

1. Create account at [render.com](https://render.com)
2. Create new "Web Service"
3. Connect your GitHub repository
4. Configure:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
5. Add environment variable: `ANTHROPIC_API_KEY`
6. Deploy

### Alternative: Vercel (with limitations)

⚠️ **Note**: Vercel has timeout limits (10s free, 60s Pro) which may cause issues with multi-iteration agent loops.

#### Vercel Deployment

1. Install Vercel CLI:

```bash
npm install -g vercel
```

2. Login to Vercel:

```bash
vercel login
```

3. Deploy:

```bash
vercel
```

4. Add environment variable:

```bash
vercel env add ANTHROPIC_API_KEY
```

5. Deploy to production:

```bash
vercel --prod
```

Your API will be available at: `https://your-project.vercel.app/v1/chat/completions`

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | - | Your Anthropic API key |
| `PORT` | No | 3000 | Server port |
| `NODE_ENV` | No | development | Environment (development/production) |
| `MAX_AGENT_ITERATIONS` | No | 5 | Maximum agent loop iterations |
| `CORS_ORIGIN` | No | * | CORS origin setting |
| `LOG_LEVEL` | No | info | Logging level (error/warn/info/debug) |

## Development Notes

### Current Implementation

This is a **barebone/placeholder** implementation:

- ✅ Full OpenAI-compatible API
- ✅ Streaming with agent steps visibility
- ✅ Generator and Critique agents working together
- ⚠️ **No actual geometric shape generation yet** - agents describe shapes conceptually

### Next Steps

Future enhancements to implement:

1. **Actual geometric shape generation**:
   - SVG generation
   - Canvas commands
   - Structured geometric data

2. **Non-streaming support**: Option to return complete responses

3. **Additional agents**: More specialized agents for different tasks

4. **Authentication**: API key management

5. **Rate limiting**: Request throttling

6. **Caching**: Response caching for common requests

## Troubleshooting

### Port already in use

Change the port in `.env`:

```env
PORT=3001
```

### Anthropic API errors

- Verify your API key is correct
- Check your Anthropic account has credits
- Review rate limits

### TypeScript errors

Run type check:

```bash
npm run type-check
```

### Streaming not working

- Ensure `stream: true` in request
- Check that client supports SSE
- Verify no proxies are buffering responses

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
