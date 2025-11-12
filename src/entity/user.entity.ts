// src/entities/user.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from "typeorm";

import { Order } from "./order.entity";
import { Trade } from "./trade.entity";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column({ type: "decimal", precision: 20, scale: 8, default: 0 })
  usdtBalance: number;

  @Column({ type: "decimal", precision: 20, scale: 8, default: 0 })
  btcBalance: number;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];

  @OneToMany(() => Trade, (trade) => trade.buyer)
  buyTrades: Trade[];

  @OneToMany(() => Trade, (trade) => trade.seller)
  sellTrades: Trade[];
}
