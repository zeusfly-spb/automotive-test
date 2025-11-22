import { DataSource } from 'typeorm';
import { Item } from '../items/entities/item.entity';
import * as dotenv from 'dotenv';

dotenv.config();

async function initializeDatabase() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'testdb',
    entities: [Item],
    synchronize: true, // Используем synchronize для автоматического создания таблиц
    logging: false,
  });

  try {
    await dataSource.initialize();
    console.log('Database connection established');

    // Создаем индекс для оптимизации, если его еще нет
    const queryRunner = dataSource.createQueryRunner();
    try {
      await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS IDX_ITEMS_CREATED_AT ON items(created_at);
      `);
      console.log('Index created or already exists');
    } catch (error) {
      console.log('Index creation skipped or already exists:', error.message);
    } finally {
      await queryRunner.release();
    }

    // Проверяем количество записей
    const itemRepository = dataSource.getRepository(Item);
    const count = await itemRepository.count();

    console.log(`Current items count: ${count}`);

    // Если записей меньше 50000, запускаем seed
    if (count < 50000) {
      console.log('Starting seed process...');
      await dataSource.destroy();
      const { seed } = await import('./seed');
      await seed();
    } else {
      console.log('Database already seeded');
      await dataSource.destroy();
    }

    console.log('Database initialization completed');
  } catch (error) {
    console.error('Error during database initialization:', error);
    await dataSource.destroy().catch(() => {});
    process.exit(1);
  }
}

// Запускаем инициализацию
initializeDatabase();

