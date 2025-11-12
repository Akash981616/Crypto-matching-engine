// src/orders/orders.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { Order } from '../entity/order.entity';
import { RiskModule } from '../risk/risk.module';
import { MatchingEngineModule } from '../matching-engine/matching-engine.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order]),
    RiskModule,
    MatchingEngineModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
