// frontend/script.js
class MedicalAssistantApp {
    constructor() {
        // ✅ ПРАВИЛЬНО определяем URL бэкенда
        // В браузере нельзя использовать 0.0.0.0 - это адрес для сервера
        const isLocal = window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1' ||
                       window.location.hostname === '';
        
        // Используем localhost вместо 0.0.0.0
        this.apiUrl = isLocal 
            ? 'https://faceted-rupture-licorice.ngrok-free.dev'   // ✅ Правильный адрес для браузера
            : '/api';
        
        console.log('🔗 API URL:', this.apiUrl);
        console.log('📍 Хост:', window.location.hostname);
        
        this.messages = [];
        this.isProcessing = false;
        this.userId = this.getUserId();
        this.sessionId = this.generateSessionId();
        
        // DOM элементы
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.chatContainer = document.getElementById('chatContainer');
        this.messagesContainer = document.getElementById('messagesContainer');
        this.welcomeMessage = document.getElementById('welcomeMessage');
        this.charCount = document.getElementById('charCount');
        this.clearChatBtn = document.getElementById('clearChat');
        this.toggleThemeBtn = document.getElementById('toggleTheme');
        
        this.init();
    }
    
    init() {
        this.telegramUser = window.Telegram?.WebApp?.initDataUnsafe?.user || null;
        
        if (window.Telegram?.WebApp) {
            window.Telegram.WebApp.ready();
            window.Telegram.WebApp.expand();
        }
        
        this.setupEventListeners();
        this.loadSuggestions();
        this.applyTheme();
        
        if (this.telegramUser) {
            this.showWelcomeMessage(`Здравствуйте, ${this.telegramUser.first_name}! 👋`);
        }
    }
    
    setupEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        this.messageInput.addEventListener('input', () => {
            this.messageInput.style.height = 'auto';
            this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 120) + 'px';
            this.charCount.textContent = this.messageInput.value.length;
        });
        
        this.clearChatBtn.addEventListener('click', () => this.clearChat());
        this.toggleThemeBtn.addEventListener('click', () => this.toggleTheme());
        
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('quick-question-btn')) {
                const question = e.target.dataset.question;
                if (question) {
                    this.messageInput.value = question;
                    this.sendMessage();
                }
            }
        });
    }
    
    async sendMessage() {
        const text = this.messageInput.value.trim();
        if (!text || this.isProcessing) return;
        
        this.welcomeMessage.style.display = 'none';
        this.addMessage(text, 'user');
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        this.charCount.textContent = '0';
        
        this.isProcessing = true;
        this.sendButton.disabled = true;
        this.showTypingIndicator();
        
        try {
            console.log('📤 Отправка вопроса:', text);
            console.log('📡 URL запроса:', `${this.apiUrl}/ask`);
            
            const response = await fetch(`${this.apiUrl}/ask`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    question: text,
                    user_id: this.userId,
                    session_id: this.sessionId
                })
            });
            
            console.log('📥 Статус ответа:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ Ошибка ответа:', response.status, errorText);
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('✅ Ответ получен:', data);
            
            this.hideTypingIndicator();
            this.addMessage(data.answer, 'bot', data.sources);
            
        } catch (error) {
            console.error('❌ Детали ошибки:', error);
            this.hideTypingIndicator();
            
            let errorMessage = '😔 Извините, произошла ошибка при обработке вашего вопроса.';
            
            if (error.message.includes('Failed to fetch')) {
                errorMessage = `🔌 Не удается подключиться к серверу (${this.apiUrl}). 
                Проверьте: 
                1. Запущен ли бэкенд (python app.py)
                2. Правильный ли порт (8000)
                3. Откройте в браузере http://localhost:8000/health`;
            } else if (error.message.includes('status: 503')) {
                errorMessage = '⚙️ Сервер еще инициализируется. Подождите 10-20 секунд и попробуйте снова.';
            } else if (error.name === 'AbortError') {
                errorMessage = '⏰ Превышено время ожидания ответа. Пожалуйста, попробуйте позже.';
            }
            
            this.addMessage(errorMessage, 'bot', [], true);
        } finally {
            this.isProcessing = false;
            this.sendButton.disabled = false;
            this.messageInput.focus();
        }
    }
    
    addMessage(text, type, sources = [], isError = false) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        if (isError) {
            messageDiv.classList.add('error');
        }
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        const formattedText = this.formatMessage(text);
        contentDiv.innerHTML = formattedText;
        
        const timeSpan = document.createElement('span');
        timeSpan.className = 'message-time';
        timeSpan.textContent = new Date().toLocaleTimeString('ru-RU', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        contentDiv.appendChild(timeSpan);
        
        if (sources && sources.length > 0) {
            const sourcesDiv = document.createElement('div');
            sourcesDiv.className = 'message-sources';
            sourcesDiv.innerHTML = '<strong>📚 Источники:</strong><br>';
            sources.slice(0, 3).forEach((source, index) => {
                sourcesDiv.innerHTML += `${index + 1}. ${source.substring(0, 100)}...<br>`;
            });
            contentDiv.appendChild(sourcesDiv);
        }
        
        messageDiv.appendChild(contentDiv);
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
        this.messages.push({ text, type, timestamp: new Date() });
    }
    
    formatMessage(text) {
        let formatted = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>')
            .replace(/• (.*?)(<br>|$)/g, '• $1$2');
        return formatted;
    }
    
    showTypingIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'message bot';
        indicator.id = 'typingIndicator';
        indicator.innerHTML = `
            <div class="message-content">
                <div class="typing-indicator">
                    <span class="typing-dot"></span>
                    <span class="typing-dot"></span>
                    <span class="typing-dot"></span>
                </div>
            </div>
        `;
        this.messagesContainer.appendChild(indicator);
        this.scrollToBottom();
    }
    
    hideTypingIndicator() {
        const indicator = document.getElementById('typingIndicator');
        if (indicator) {
            indicator.remove();
        }
    }
    
    scrollToBottom() {
        setTimeout(() => {
            this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
        }, 100);
    }
    
    async loadSuggestions() {
        try {
            console.log('🔄 Загрузка подсказок...');
            const response = await fetch(`${this.apiUrl}/suggest`);
            
            if (response.ok) {
                const data = await response.json();
                const container = document.getElementById('quickQuestions');
                container.innerHTML = data.suggestions.map(q => 
                    `<button class="quick-question-btn" data-question="${q}">${q}</button>`
                ).join('');
                console.log('✅ Подсказки загружены');
            } else {
                console.error('❌ Ошибка загрузки подсказок:', response.status);
            }
        } catch (error) {
            console.error('❌ Error loading suggestions:', error);
        }
    }
    
    clearChat() {
        if (this.messages.length === 0) return;
        
        if (confirm('Очистить историю чата?')) {
            this.messagesContainer.innerHTML = '';
            this.messages = [];
            this.welcomeMessage.style.display = 'block';
            this.scrollToBottom();
        }
    }
    
    toggleTheme() {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        
        const icon = this.toggleThemeBtn.querySelector('i');
        icon.className = newTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
    
    applyTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        const icon = this.toggleThemeBtn.querySelector('i');
        icon.className = savedTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
    
    getUserId() {
        if (window.Telegram?.WebApp?.initDataUnsafe?.user?.id) {
            return String(window.Telegram.WebApp.initDataUnsafe.user.id);
        }
        return `user_${Date.now()}`;
    }
    
    generateSessionId() {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    showWelcomeMessage(message) {
        const welcome = this.welcomeMessage;
        const p = welcome.querySelector('p:first-of-type');
        if (p) {
            p.textContent = message;
        }
    }
}

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Запуск приложения...');
    const app = new MedicalAssistantApp();
});