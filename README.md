# Crypto Exchange Trading System

A high-performance cryptocurrency exchange backend built with NestJS, featuring a matching engine, order book management, risk controls, and real-time WebSocket updates.

## Features

- **Order Matching Engine**: FIFO price-time priority matching algorithm
- **Order Types**: Market, Limit, Stop Loss, Stop Limit, Take Profit
- **Risk Management**: Pre-trade validation, balance checks, position limits
- **Real-time Updates**: WebSocket gateway for order book and trade updates
- **Database**: PostgreSQL with TypeORM
- **Trading Pairs**: BTC/USDT, ETH/USDT (extensible)

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

## Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Configure environment variables:

Copy `.env.example` to `.env` and update the values:

```bash
cp .env.example .env
```

4. Set up PostgreSQL database:

```bash
# Create database
createdb crypto_exchange

# Or using psql
psql -U postgres -c "CREATE DATABASE crypto_exchange;"
```

## Running the Application

### Development Mode

```bash
npm run start:dev
```

### Production Mode

```bash
npm run build
npm run start:prod
```

The application will start on `http://localhost:3000`

## API Documentation

Interactive API documentation is available via Swagger UI:

**Swagger UI**: `http://localhost:3000/api`

The Swagger interface provides:

- Complete API endpoint documentation
- Request/response schemas
- Interactive API testing
- Example requests and responses

## API Endpoints

### Orders

- `POST /orders` - Create a new order
  - Query param: `userId`
  - Body: `CreateOrderDto`
- `GET /orders` - Get user orders
  - Query params: `userId`, `status` (optional)
- `DELETE /orders/:id` - Cancel an order
  - Query param: `userId`

### WebSocket

Connect to `ws://localhost:3000/market-data`

Events:

- `subscribe:orderbook` - Subscribe to order book updates
- `unsubscribe:orderbook` - Unsubscribe from order book
- `orderbook:snapshot` - Initial order book state
- `orderbook:update` - Order book changes
- `trade` - Trade execution notification

## Project Structure

```
src/
├── entity/              # TypeORM entities
│   ├── order.entity.ts
│   ├── trade.entity.ts
│   └── user.entity.ts
├── matching-engine/     # Order matching logic
│   ├── matching-engine.service.ts
│   ├── order-book.ts
│   └── matching-engine.module.ts
├── orders/              # Order management
│   ├── orders.controller.ts
│   ├── orders.service.ts
│   ├── orders.module.ts
│   └── dto/
│       └── createOrder.dto.ts
├── risk/                # Risk management
│   ├── risk-management.service.ts
│   └── risk.module.ts
├── websocket/           # WebSocket gateway
│   ├── market-data.gateway.ts
│   └── websocket.module.ts
├── app.module.ts
└── main.ts
```

## Order Types

- **MARKET**: Execute immediately at best available price
- **LIMIT**: Execute at specified price or better
- **STOP_LOSS**: Trigger market order when stop price reached
- **STOP_LIMIT**: Trigger limit order when stop price reached
- **TAKE_PROFIT**: Trigger limit order at profit target

## Time In Force

- **GTC** (Good Till Cancel): Order remains active until filled or cancelled
- **IOC** (Immediate Or Cancel): Fill immediately, cancel unfilled portion
- **FOK** (Fill Or Kill): Fill completely or cancel entire order

## Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Development

```bash
# Format code
npm run format

# Lint code
npm run lint
```

## Architecture Notes

### Matching Engine

The matching engine uses an in-memory order book with price-time priority:

- Buy orders sorted descending (highest price first)
- Sell orders sorted ascending (lowest price first)
- Orders at same price level executed FIFO

### Risk Management

Pre-trade checks include:

- Balance verification
- Position limits
- Price reasonability (fat finger protection)
- Order size limits

### Database Transactions

Trade execution uses database transactions to ensure atomicity:

- Order updates
- Trade creation
- Balance adjustments

All operations succeed or fail together.

## License

UNLICENSED
