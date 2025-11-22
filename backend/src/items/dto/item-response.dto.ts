export class ItemResponseDto {
  id: number;
  name: string;
  createdAt: Date;
}

export class ItemsListResponseDto {
  items: ItemResponseDto[];
  total: number;
  limit: number;
  offset: number;
}

