import { Body, Controller, Get, Param, ParseIntPipe, Put } from '@nestjs/common';
import { Redis } from 'ioredis';
import { MenuService } from './menu.service.js';

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');

@Controller('v1/restaurants/:rid/menu')
export class MenuController {
  constructor(private readonly menus: MenuService) {}

  @Get()
  async get(@Param('rid', ParseIntPipe) rid: number) {
    const key = `menu:${rid}`;
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached);                 // cache hit
    const menu = await this.menus.loadMenuFromDb(rid);     // cache miss: go to the "database"
    await redis.set(key, JSON.stringify(menu), 'EX', 60);  // keep it for 60 s
    return menu;
  }

  @Put()
  async update(@Param('rid', ParseIntPipe) rid: number, @Body() body: { item: string; priceCents: number }) {
    await this.menus.updatePrice(rid, body.item, body.priceCents);
    return { ok: true };
  }
}