import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Item } from './entities/item.entity';
import { GetItemsDto } from './dto/get-items.dto';
import { ItemsListResponseDto, ItemResponseDto } from './dto/item-response.dto';

@Injectable()
export class ItemsService {
  constructor(
    @InjectRepository(Item)
    private readonly itemsRepository: Repository<Item>,
  ) {}

  async findAll(query: GetItemsDto): Promise<ItemsListResponseDto> {
    const limit = query.limit || 10;
    const offset = query.offset || 0;

    // Используем QueryBuilder для оптимизации запроса
    const [items, total] = await this.itemsRepository
      .createQueryBuilder('item')
      .orderBy('item.created_at', 'DESC')
      .limit(limit)
      .offset(offset)
      .cache(true, 30000) // Кэш на 30 секунд
      .getManyAndCount();

    return {
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        createdAt: item.createdAt,
      })) as ItemResponseDto[],
      total,
      limit,
      offset,
    };
  }
}

