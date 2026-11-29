// Baatyr — голосовой и текстовый помощник KGVmap
// Использует Web Speech API (бесплатно, в браузере)

const Baatyr = {
  enabled: true,
  voiceMode: true,          // true = голос, false = только чат
  recognition: null,
  synthesis: window.speechSynthesis,
  isListening: false,
  userType: null,           // wheelchair | vision | hearing | null

  init() {
    this.loadSettings();
    this.setupSpeech();
    this.bindUI();

    // Приветствие при заходе (с задержкой, чтобы браузер разрешил звук)
    setTimeout(() => {
      if (this.enabled && this.voiceMode) {
        this.speak("Салам! Мен Баатыр, сенин жардамчың. Карта же бөлүмдөр боюнча сура. Өчүрүү үчүн баскычты бас.", "ru");
        // Более понятная русская версия
        setTimeout(() => {
          this.speak("Привет! Я Баатыр, твой помощник по доступности. Спроси про барьеры рядом или открой разделы. Чтобы выключить голос — нажми кнопку.", "ru");
        }, 100);
      }
    }, 1800);
  },

  loadSettings() {
    const s = localStorage.getItem("baatyr_settings");
    if (s) {
      try {
        const parsed = JSON.parse(s);
        this.enabled = parsed.enabled !== false;
        this.voiceMode = parsed.voiceMode !== false;
        this.userType = parsed.userType || null;
      } catch(e) {}
    }
  },

  saveSettings() {
    localStorage.setItem("baatyr_settings", JSON.stringify({
      enabled: this.enabled,
      voiceMode: this.voiceMode,
      userType: this.userType
    }));
  },

  setupSpeech() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("SpeechRecognition не поддерживается");
      return;
    }
    this.recognition = new SpeechRecognition();
    this.recognition.lang = "ru-RU";
    this.recognition.continuous = false;
    this.recognition.interimResults = false;

    this.recognition.onresult = (event) => {
      const text = event.results[0][0].transcript.toLowerCase();
      this.handleCommand(text);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.updateMicButton();
    };

    this.recognition.onerror = () => {
      this.isListening = false;
      this.updateMicButton();
      this.reply("Не расслышал. Попробуй ещё раз или напиши в чат.");
    };
  },

  bindUI() {
    // Кнопка микрофона
    const mic = document.getElementById("baatyr-mic");
    if (mic) {
      mic.addEventListener("click", () => this.toggleListen());
    }

    // Переключатель голос/чат
    const toggleVoice = document.getElementById("baatyr-toggle-voice");
    if (toggleVoice) {
      toggleVoice.addEventListener("click", () => {
        this.voiceMode = !this.voiceMode;
        this.saveSettings();
        this.updateUI();
        this.reply(this.voiceMode ? "Голосовой режим включён" : "Теперь только текстовый чат");
      });
    }

    // Выключить Баатыра
    const disableBtn = document.getElementById("baatyr-disable");
    if (disableBtn) {
      disableBtn.addEventListener("click", () => {
        this.enabled = false;
        this.saveSettings();
        this.synthesis.cancel();
        document.getElementById("baatyr-panel").classList.add("hidden");
        document.getElementById("baatyr-fab").classList.remove("hidden");
        showToast("Баатыр выключен. Нажми на иконку, чтобы вернуть");
      });
    }

    // Открыть панель
    const fab = document.getElementById("baatyr-fab");
    if (fab) {
      fab.addEventListener("click", () => {
        this.enabled = true;
        this.saveSettings();
        document.getElementById("baatyr-panel").classList.remove("hidden");
        fab.classList.add("hidden");
      });
    }

    // Отправка текста
    const sendBtn = document.getElementById("baatyr-send");
    const input = document.getElementById("baatyr-input");
    if (sendBtn && input) {
      const send = () => {
        const text = input.value.trim();
        if (!text) return;
        this.addMessage(text, "user");
        input.value = "";
        this.handleCommand(text.toLowerCase());
      };
      sendBtn.addEventListener("click", send);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
    }
  },

  toggleListen() {
    if (!this.recognition) {
      this.reply("Голосовой ввод не поддерживается в этом браузере. Напиши текстом.");
      return;
    }
    if (this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    } else {
      this.recognition.start();
      this.isListening = true;
      this.updateMicButton();
    }
  },

  updateMicButton() {
    const mic = document.getElementById("baatyr-mic");
    if (mic) {
      mic.classList.toggle("listening", this.isListening);
      mic.textContent = this.isListening ? "🔴" : "🎤";
    }
  },

  updateUI() {
    const voiceBtn = document.getElementById("baatyr-toggle-voice");
    if (voiceBtn) {
      voiceBtn.textContent = this.voiceMode ? "🔊 Голос" : "💬 Чат";
    }
  },

  speak(text, lang = "ru") {
    if (!this.voiceMode || !this.enabled || !this.synthesis) return;
    this.synthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "ky" ? "ky-KG" : "ru-RU";
    utter.rate = 0.95;
    this.synthesis.speak(utter);
  },

  reply(text) {
    this.addMessage(text, "baatyr");
    if (this.voiceMode) this.speak(text);
  },

  addMessage(text, who) {
    const box = document.getElementById("baatyr-messages");
    if (!box) return;
    const div = document.createElement("div");
    div.className = "baatyr-msg " + who;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  },

  // === Команды ===
  handleCommand(text) {
    // Приветствие
    if (/привет|салам|здравствуй|эй баатыр|баатыр/.test(text)) {
      this.reply("Слушаю тебя. Спроси: что рядом, барьеры в ста метрах, открой раздел коляска, или просто напиши вопрос.");
      return;
    }

    // Выключить голос
    if (/выключи голос|только текст|без голоса/.test(text)) {
      this.voiceMode = false;
      this.saveSettings();
      this.updateUI();
      this.reply("Хорошо, теперь только текстом.");
      return;
    }

    // Включить голос
    if (/включи голос|говори|голосовой/.test(text)) {
      this.voiceMode = true;
      this.saveSettings();
      this.updateUI();
      this.reply("Голосовой режим снова включён.");
      return;
    }

    // Что рядом / барьеры
    if (/рядом|близко|в (ста|100|двухстах|200) метр|барьер|отступ|пандус|можно ли пройти|проехать/.test(text)) {
      this.answerNearby(text);
      return;
    }

    // Открыть разделы
    if (/коляск|дцп|wheelchair/.test(text)) {
      renderSection("wheelchair");
      this.reply("Открыл раздел Коляска и ДЦП.");
      return;
    }
    if (/незряч|слабовидящ|зрение|vision/.test(text)) {
      renderSection("vision");
      this.reply("Открыл раздел для незрячих и слабовидящих.");
      return;
    }
    if (/слабослыш|слух|hearing/.test(text)) {
      renderSection("hearing");
      this.reply("Открыл раздел для слабослышащих.");
      return;
    }
    if (/родител|льгот|документ|ипр/.test(text)) {
      renderSection("parents");
      this.reply("Открыл раздел для родителей.");
      return;
    }

    // Карта
    if (/карта|открой карту|покажи карту/.test(text)) {
      showView("map");
      this.reply("Открыл карту.");
      return;
    }

    // Помощь
    if (/помощь|что ты умеешь|команды|справка/.test(text)) {
      this.reply("Я умею: сказать что рядом с тобой, открыть разделы (коляска, незрячие, слабослышащие, родители), переключать голос и текст. Спроси, например: «Баатыр, что рядом в ста метрах?»");
      return;
    }

    // Фоллбэк
    this.reply("Пока я лучше всего понимаю вопросы про барьеры рядом и команды открыть разделы. Попробуй спросить: «что рядом?» или «открой раздел родителям».");
  },

  answerNearby(text) {
    const pos = (typeof getUserPosition === "function") ? getUserPosition() : null;
    if (!pos) {
      this.reply("Я не знаю, где ты находишься. Нажми кнопку геолокации на карте и разреши доступ.");
      return;
    }

    let radius = 150;
    if (/200|двухст/.test(text)) radius = 250;
    if (/50|пятидесят/.test(text)) radius = 80;

    const all = (typeof getAllBarriers === "function") ? getAllBarriers() : [];
    const nearby = all
      .map(b => ({ ...b, distance: haversine(pos.lat, pos.lng, b.lat, b.lng) }))
      .filter(b => b.distance <= radius)
      .sort((a, b) => a.distance - b.distance);

    if (nearby.length === 0) {
      this.reply(`В радиусе ${radius} метров явных отмеченных барьеров нет. Но это не значит, что путь идеальный — данные пока собираются.`);
      return;
    }

    const problems = nearby.filter(b => b.type !== "good");
    const goods = nearby.filter(b => b.type === "good");

    let answer = `В радиусе примерно ${radius} метров я вижу ${nearby.length} отметок. `;

    if (problems.length) {
      const first = problems[0];
      const dist = Math.round(first.distance);
      answer += `Ближайшая проблема: ${first.title} — около ${dist} метров. `;
    }
    if (goods.length) {
      answer += `Есть и удобные места: ${goods.length} штук. `;
    }

    answer += "Открой карту, чтобы посмотреть подробнее.";
    this.reply(answer);

    // Показать на карте
    if (typeof showView === "function") showView("map");
    if (typeof map !== "undefined" && map) {
      map.setView([pos.lat, pos.lng], 17);
    }
  }
};

// Запуск после загрузки
document.addEventListener("DOMContentLoaded", () => {
  // Небольшая задержка, чтобы остальные скрипты успели
  setTimeout(() => Baatyr.init(), 400);
});
