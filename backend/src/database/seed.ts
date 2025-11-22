import { DataSource } from 'typeorm';
import { Item } from '../items/entities/item.entity';
import * as dotenv from 'dotenv';

dotenv.config();

let dataSourceInstance: DataSource | null = null;

function getDataSource(): DataSource {
  if (!dataSourceInstance) {
    dataSourceInstance = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT, 10) || 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'testdb',
      entities: [Item],
      synchronize: false,
      logging: false,
    });
  }
  return dataSourceInstance;
}

export async function seed() {
  const dataSource = getDataSource();
  
  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      console.log('Data Source has been initialized!');
    }

    const itemRepository = dataSource.getRepository(Item);

    // Проверяем, есть ли уже записи
    const existingCount = await itemRepository.count();
    if (existingCount >= 50000) {
      console.log(`Database already has ${existingCount} items. Skipping seed.`);
      if (dataSource.isInitialized) {
        await dataSource.destroy();
        dataSourceInstance = null;
      }
      return;
    }

    console.log(`Current items count: ${existingCount}`);
    console.log('Starting seed...');

    const batchSize = 1000;
    const totalRecords = 50000;
    const recordsToInsert = totalRecords - existingCount;

    for (let i = 0; i < recordsToInsert; i += batchSize) {
      const items = [];
      const currentBatch = Math.min(batchSize, recordsToInsert - i);

      for (let j = 0; j < currentBatch; j++) {
        const item = new Item();
        item.name = `Item ${existingCount + i + j + 1}`;
        item.createdAt = new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000); // Random date within last 30 days
        items.push(item);
      }

      await itemRepository.save(items);
      console.log(`Inserted ${Math.min(i + currentBatch, recordsToInsert)} / ${recordsToInsert} records`);
    }

    const finalCount = await itemRepository.count();
    console.log(`Seed completed! Total items in database: ${finalCount}`);

    if (dataSource.isInitialized) {
      await dataSource.destroy();
      dataSourceInstance = null;
    }
  } catch (error) {
    console.error('Error during seeding:', error);
    if (dataSource.isInitialized) {
      await dataSource.destroy().catch(() => {});
      dataSourceInstance = null;
    }
    throw error;
  }
}

// Если файл запущен напрямую
if (require.main === module) {
  seed()
    .then(() => {
      console.log('Seed completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exit(1);
    });
}
