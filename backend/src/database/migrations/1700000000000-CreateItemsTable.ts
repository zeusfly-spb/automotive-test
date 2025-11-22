import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateItemsTable1700000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'items',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'name',
            type: 'text',
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Создаем индекс для оптимизации сортировки и пагинации
    await queryRunner.createIndex(
      'items',
      new TableIndex({
        name: 'IDX_ITEMS_CREATED_AT',
        columnNames: ['created_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('items', 'IDX_ITEMS_CREATED_AT');
    await queryRunner.dropTable('items');
  }
}

