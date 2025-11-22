<template>
  <div class="app">
    <header class="header">
      <h1>Нагрузочное тестирование API</h1>
    </header>

    <main class="main">
      <div class="container">
        <div class="form-section">
          <h2>Настройки теста</h2>
          <form @submit.prevent="startLoadTest" class="form">
            <div class="form-group">
              <label for="requestsCount">Количество запросов:</label>
              <input
                id="requestsCount"
                v-model.number="requestsCount"
                type="number"
                min="1"
                :disabled="isRunning"
                required
              />
            </div>

            <div class="form-group">
              <label for="delayMs">Задержка между запросами (мс):</label>
              <input
                id="delayMs"
                v-model.number="delayMs"
                type="number"
                min="0"
                :disabled="isRunning"
                required
              />
            </div>

            <div class="form-group">
              <label for="parallel">Параллельные запросы:</label>
              <input
                id="parallel"
                v-model.number="parallelRequests"
                type="number"
                min="1"
                :disabled="isRunning"
                required
              />
            </div>

            <div class="form-group">
              <label for="apiUrl">API URL:</label>
              <input
                id="apiUrl"
                v-model="apiUrl"
                type="text"
                :disabled="isRunning"
                required
              />
            </div>

            <button type="submit" :disabled="isRunning" class="btn btn-primary">
              {{ isRunning ? 'Тест выполняется...' : 'Старт нагрузочного теста' }}
            </button>

            <button
              v-if="isRunning"
              type="button"
              @click="stopTest"
              class="btn btn-danger"
            >
              Остановить
            </button>
          </form>
        </div>

        <div class="results-section">
          <h2>Результаты тестирования</h2>

          <div class="stats">
            <div class="stat-card">
              <div class="stat-label">Отправлено запросов</div>
              <div class="stat-value">{{ stats.sent }}</div>
            </div>

            <div class="stat-card success">
              <div class="stat-label">Успешно</div>
              <div class="stat-value">{{ stats.success }}</div>
            </div>

            <div class="stat-card error">
              <div class="stat-label">Ошибок</div>
              <div class="stat-value">{{ stats.errors }}</div>
            </div>

            <div class="stat-card">
              <div class="stat-label">Время выполнения</div>
              <div class="stat-value">{{ formatTime(stats.elapsedTime) }}</div>
            </div>
          </div>

          <div class="progress-bar">
            <div
              class="progress-fill"
              :style="{ width: `${progress}%` }"
            ></div>
          </div>

          <div class="logs">
            <h3>Последние результаты ({{ lastResults.length }})</h3>
            <div class="log-list">
              <div
                v-for="(result, index) in lastResults.slice().reverse()"
                :key="index"
                :class="['log-item', result.success ? 'success' : 'error']"
              >
                <span class="log-time">{{ formatTime(result.time) }}</span>
                <span class="log-status">{{ result.success ? '✓' : '✗' }}</span>
                <span class="log-duration">{{ result.duration }}ms</span>
                <span v-if="result.error" class="log-error">{{ result.error }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script>
import axios from 'axios';

export default {
  name: 'App',
  data() {
    return {
      requestsCount: 100,
      delayMs: 100,
      parallelRequests: 5,
      apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:3000/items',
      isRunning: false,
      shouldStop: false,
      stats: {
        sent: 0,
        success: 0,
        errors: 0,
        elapsedTime: 0,
      },
      startTime: null,
      lastResults: [],
      maxLastResults: 50,
    };
  },
  computed: {
    progress() {
      if (!this.isRunning || this.requestsCount === 0) return 0;
      return Math.min((this.stats.sent / this.requestsCount) * 100, 100);
    },
  },
  methods: {
    async startLoadTest() {
      this.isRunning = true;
      this.shouldStop = false;
      this.stats = {
        sent: 0,
        success: 0,
        errors: 0,
        elapsedTime: 0,
      };
      this.startTime = Date.now();
      this.lastResults = [];

      const intervalId = setInterval(() => {
        if (this.startTime) {
          this.stats.elapsedTime = Date.now() - this.startTime;
        }
      }, 100);

      try {
        if (this.parallelRequests > 1) {
          await this.runParallelLoadTest();
        } else {
          await this.runSequentialLoadTest();
        }
      } finally {
        clearInterval(intervalId);
        this.isRunning = false;
        if (this.startTime) {
          this.stats.elapsedTime = Date.now() - this.startTime;
        }
      }
    },

    async runSequentialLoadTest() {
      for (let i = 0; i < this.requestsCount && !this.shouldStop; i++) {
        await this.makeRequest();
        if (this.delayMs > 0 && i < this.requestsCount - 1) {
          await this.sleep(this.delayMs);
        }
      }
    },

    async runParallelLoadTest() {
      for (let i = 0; i < this.requestsCount; i += this.parallelRequests) {
        if (this.shouldStop) break;
        const batch = [];
        const batchSize = Math.min(this.parallelRequests, this.requestsCount - i);
        for (let j = 0; j < batchSize; j++) {
          batch.push(this.makeRequest());
        }
        await Promise.all(batch);
        if (this.delayMs > 0 && i + this.parallelRequests < this.requestsCount && !this.shouldStop) {
          await this.sleep(this.delayMs);
        }
      }
    },

    async makeRequest() {
      if (this.shouldStop) return;

      const requestStart = Date.now();
      this.stats.sent++;

      try {
        const response = await axios.get(this.apiUrl, {
          params: {
            limit: 10,
            offset: 0,
          },
          timeout: 30000,
        });

        const duration = Date.now() - requestStart;
        this.stats.success++;
        this.addResult({
          success: true,
          duration,
          time: duration,
        });
      } catch (error) {
        const duration = Date.now() - requestStart;
        this.stats.errors++;
        this.addResult({
          success: false,
          duration,
          time: duration,
          error: error.message || 'Unknown error',
        });
      }
    },

    addResult(result) {
      this.lastResults.push(result);
      if (this.lastResults.length > this.maxLastResults) {
        this.lastResults.shift();
      }
    },

    stopTest() {
      this.shouldStop = true;
    },

    sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    },

    formatTime(ms) {
      if (!ms) return '0мс';
      if (ms < 1000) return `${ms}мс`;
      const seconds = Math.floor(ms / 1000);
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      if (minutes > 0) {
        return `${minutes}м ${remainingSeconds}с`;
      }
      return `${seconds}с`;
    },
  },
};
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu,
    Cantarell, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
}

.app {
  min-height: 100vh;
}

.header {
  background: rgba(255, 255, 255, 0.95);
  padding: 2rem;
  text-align: center;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.header h1 {
  color: #333;
  font-size: 2rem;
}

.main {
  padding: 2rem;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
}

.form-section,
.results-section {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.form-section h2,
.results-section h2 {
  color: #333;
  margin-bottom: 1.5rem;
  font-size: 1.5rem;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-weight: 600;
  color: #555;
}

.form-group input {
  padding: 0.75rem;
  border: 2px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  transition: border-color 0.3s;
}

.form-group input:focus {
  outline: none;
  border-color: #667eea;
}

.form-group input:disabled {
  background: #f5f5f5;
  cursor: not-allowed;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-primary {
  background: #667eea;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #5568d3;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-danger {
  background: #e74c3c;
  color: white;
  margin-left: 1rem;
}

.btn-danger:hover {
  background: #c0392b;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(231, 76, 60, 0.4);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: #f8f9fa;
  padding: 1.5rem;
  border-radius: 8px;
  text-align: center;
  border-left: 4px solid #667eea;
}

.stat-card.success {
  border-left-color: #27ae60;
}

.stat-card.error {
  border-left-color: #e74c3c;
}

.stat-label {
  font-size: 0.9rem;
  color: #666;
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 2rem;
  font-weight: bold;
  color: #333;
}

.progress-bar {
  width: 100%;
  height: 30px;
  background: #e9ecef;
  border-radius: 15px;
  overflow: hidden;
  margin-bottom: 2rem;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
  transition: width 0.3s ease;
}

.logs {
  margin-top: 2rem;
}

.logs h3 {
  margin-bottom: 1rem;
  color: #333;
}

.log-list {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 1rem;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.5rem;
  margin-bottom: 0.5rem;
  border-radius: 4px;
  background: #f8f9fa;
}

.log-item.success {
  background: #d4edda;
}

.log-item.error {
  background: #f8d7da;
}

.log-time {
  font-size: 0.85rem;
  color: #666;
  min-width: 80px;
}

.log-status {
  font-weight: bold;
  min-width: 20px;
}

.log-item.success .log-status {
  color: #27ae60;
}

.log-item.error .log-status {
  color: #e74c3c;
}

.log-duration {
  font-size: 0.9rem;
  color: #555;
  min-width: 80px;
}

.log-error {
  font-size: 0.85rem;
  color: #e74c3c;
  flex: 1;
}
</style>

