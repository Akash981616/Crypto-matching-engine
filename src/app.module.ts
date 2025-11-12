// src/app.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { User } from './entity/user.entity';
import { Order } from './entity/order.entity';
import { Trade } from './entity/trade.entity';
import { OrdersModule } from './orders/orders.module';
import { MatchingEngineModule } from './matching-engine/matching-engine.module';
import { RiskModule } from './risk/risk.module';
import { WebSocketModule } from './websocket/websocket.module';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: Number.parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'crypto_exchange',
      entities: [User, Order, Trade],
      synchronize: true, // Set to false in production!
      logging: true,
    }),
    OrdersModule,
    MatchingEngineModule,
    RiskModule,
    WebSocketModule,
  ],
})
export class AppModule {}
