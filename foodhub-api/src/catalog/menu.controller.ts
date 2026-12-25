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

    const lockKey = `lock:${key}`;
    const gotLock = await redis.set(lockKey, '1', 'EX', 5, 'NX');
    if (gotLock === 'OK') {
      console.log('cache miss', rid);
      const menu = await this.menus.loadMenuFromDb(rid);   // only 1 caller hits the DB
      await redis.set(key, JSON.stringify(menu), 'EX', 5); // keep it for 5 s
      await redis.del(lockKey);
      return menu;
    }

    // others wait 50 ms and read the cache again
    await new Promise((r) => setTimeout(r, 50));
    const retry = await redis.get(key);
    if (retry) return JSON.parse(retry);
    return this.menus.loadMenuFromDb(rid);                 // fallback if still missing
  }
  
  @Put()
  async update(@Param('rid', ParseIntPipe) rid: number, @Body() body: { item: string; priceCents: number }) {
    await this.menus.updatePrice(rid, body.item, body.priceCents);
    await redis.del(`menu:${rid}`);
    return { ok: true };
  }
}