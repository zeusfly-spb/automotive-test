import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { DataSource } from 'typeorm';
import { Item } from './items/entities/item.entity';

async function initializeDatabase() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'testdb',
    entities: [Item],
    synchronize: true, // Автоматическое создание таблиц
    logging: false,
  });

  try {
    await dataSource.initialize();
    console.log('Database connection established for initialization');

    // Создаем индекс для оптимизации
    const queryRunner = dataSource.createQueryRunner();
    try {
      // Индекс будет создан автоматически через @Index декоратор в entity
      console.log('Index created or already exists');
    } catch (error) {
      console.log('Index creation skipped:', error.message);
    } finally {
      await queryRunner.release();
    }

    // Проверяем количество записей и заполняем если нужно
    const itemRepository = dataSource.getRepository(Item);
    const count = await itemRepository.count();
    console.log(`Current items count: ${count}`);

    if (count < 50000) {
      console.log('Starting seed process...');
      await dataSource.destroy();

      // Импортируем и запускаем seed
      const { seed } = await import('./database/seed');
      await seed();
    } else {
      console.log('Database already seeded');
      await dataSource.destroy();
    }
  } catch (error) {
    console.error('Error during database initialization:', error);
    await dataSource.destroy().catch(() => {});
    // Не останавливаем приложение, если инициализация не удалась
  }
}

async function bootstrap() {
  // Инициализация БД при старте
  if (process.env.AUTO_INIT_DB !== 'false') {
    console.log('Initializing database...');
    await initializeDatabase();
  }

  const app = await NestFactory.create(AppModule);
  
  // Enable CORS for frontend
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
}
bootstrap();

