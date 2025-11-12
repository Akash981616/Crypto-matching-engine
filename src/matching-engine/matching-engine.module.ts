// src/matching-engine/matching-engine.module.ts
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MatchingEngineService } from "./matching-engine.service";
import { Order } from "../entity/order.entity";
import { Trade } from "../entity/trade.entity";
import { User } from "../entity/user.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Order, Trade, User])],
  providers: [MatchingEngineService],
  exports: [MatchingEngineService],
})
export class MatchingEngineModule {}
