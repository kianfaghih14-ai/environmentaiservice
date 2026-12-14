// =============================================================================
// سامانه ملی فرماندهی، دیده‌بانی و هوش مصنوعی محیط زیست ایران
// National Environmental Command & AI Intelligence Center
// File: app.js (File 5 of 6) — SRS v1.0 — schema_version=7.0
// =============================================================================

// =============================================================================
// §1 — ثابت‌های سراسری (Global Constants — No magic numbers)
// =============================================================================

const CFG = Object.freeze({
  // داده
  NEWS_JSON_PATH:    "news_data.json",
  SCHEMA_VERSION:    "7.0",
  TWENTY_FOUR_H:     86400,

  // هوش مصنوعی
  GEMINI_MODEL:      "gemini-2.0-flash",
  GEMINI_ENDPOINT:   "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
  GEMINI_TIMEOUT_MS: 30000,
  TEMPERATURE:       0.65,
  MAX_OUTPUT_TOKENS: 3000,
  TOP_P:             0.88,
  TOP_K:             40,

  // localStorage keys
  API_KEY_STORAGE:   "doe_gemini_api_key_v5",
  DARK_MODE_STORAGE: "doe_dark_mode_v1",
  TAB_STORAGE:       "doe_active_tab_v1",

  // UI
  FILTER_DEBOUNCE_MS: 180,
  COPY_RESET_MS:      2200,
  MAX_COPILOT_CTX:    18,
  CHART_ANIMATE_MS:   700,
});

// برچسب‌های فارسی معاونت‌ها
const CATEGORY_LABELS = Object.freeze({
  human_env:           "🏭 انسانی و صنعت",
  natural_env:         "🐆 طبیعی و تنوع",
  marine_wetlands:     "💧 دریایی و تالاب",
  climate_soil:        "🌡️ اقلیم و خاک",
  governance_rangers:  "⚖️ حکمرانی",
});

const CATEGORY_LABELS_FULL = Object.freeze({
  human_env:           "معاونت محیط زیست انسانی و صنعت",
  natural_env:         "معاونت محیط زیست طبیعی و تنوع زیستی",
  marine_wetlands:     "معاونت دریایی و تالاب‌ها",
  climate_soil:        "تغییر اقلیم، آب، خاک و جنگل",
  governance_rangers:  "حکمرانی، حقوقی، مجلس و یگان حفاظت",
});

const SEVERITY_LABELS = Object.freeze({
  critical: "🔴 بحران قرمز",
  warning:  "🟠 هشدار نارنجی",
  normal:   "🟢 رصد عادی",
});

const STANCE_LABELS = Object.freeze({
  critical_of_doe: "⚠️ نقد عملکرد سازمان",
  positive_action: "✅ اقدام مثبت سازمان",
  neutral_report:  "📋 گزارش خبری",
});

// ایموجی ۱۰ کانون استراتژیک ملی
const ASSET_EMOJI = Object.freeze({
  "دریاچه ارومیه":                  "🌊",
  "تالاب میانکاله":                  "🦢",
  "تالاب هورالعظیم":                 "🌾",
  "تالاب انزلی":                     "🐟",
  "تالاب گاوخونی و زاینده‌رود":      "🏜️",
  "تالاب هامون":                     "🌵",
  "جنگل‌های زاگرس":                  "🌳",
  "جنگل‌های هیرکانی":                "🌲",
  "خلیج فارس و سواحل مکران":         "🐠",
  "هوای کلان‌شهرها":                 "🏙️",
});

// رنگ‌های معاونت‌ها برای چارت‌ها
const CATEGORY_COLORS = Object.freeze({
  human_env:          "#6366f1",
  natural_env:        "#059669",
  marine_wetlands:    "#0284c7",
  climate_soil:       "#d97706",
  governance_rangers: "#7c3aed",
});

// =============================================================================
// §2 — تابع اصلی Alpine.js (Main Alpine.js Component)
// =============================================================================

function envApp() {
  return {

    // ─── State: داده ────────────────────────────────────────────────────────
    news:          [],
    filteredNews:  [],
    stats:         null,
    categoryMeta:  {},
    lastUpdated:   "",
    loading:       false,
    errorMsg:      "",

    // ─── State: تب‌ها ────────────────────────────────────────────────────────
    activeTab: "command",
    tabs: [
      { id: "command", icon: "📡", label: "میز فرماندهی" },
      { id: "bi",      icon: "📊", label: "داشبورد BI"   },
      { id: "atlas",   icon: "🗺️", label: "اطلس بحران"   },
      { id: "redroom", icon: "🚨", label: "اتاق وضعیت قرمز" },
    ],

    // ─── State: فیلترها ──────────────────────────────────────────────────────
    filters: {
      search:    "",
      category:  "",
      severity:  "",
      province:  "",
      stance:    "",
      asset:     "",
      timeRange: "0",
    },
    _filterTimer: null,

    // ─── State: UI ───────────────────────────────────────────────────────────
    darkMode:        false,
    showApiModal:    false,
    showAiModal:     false,
    showApiKeyValue: false,
    copySuccess:     false,

    // ─── State: API Key ──────────────────────────────────────────────────────
    apiKey:      "",
    apiKeyInput: "",

    // ─── State: هوش مصنوعی ──────────────────────────────────────────────────
    aiLoading:        false,
    aiOutput:         "",
    aiModalTitle:     "",
    aiModalType:      "",
    copilotQuestion:  "",
    copilotHistory:   [],   // [{role, parts:[{text}]}]
    copilotPrompts: [
      "خلاصه بحران‌های ۲۴ ساعت اخیر را بده",
      "وضعیت یوزپلنگ ایرانی چیست؟",
      "راهکار فوری برای کاهش آلودگی هوا چیست؟",
      "مقایسه وضعیت تالاب‌های کشور",
      "پیشنهاد مصوبه برای حل بحران آب",
      "ارزیابی عملکرد یگان حفاظت",
    ],

    // ─── State: چارت‌ها ──────────────────────────────────────────────────────
    _charts: {},

    // =========================================================================
    // §3 — راه‌اندازی (Initialization)
    // =========================================================================

    async init() {
      // بارگذاری تنظیمات ذخیره‌شده
      this._loadPersistedSettings();

      // بارگذاری اخبار
      await this.loadNews();

      // راه‌اندازی چارت‌ها هنگام رفتن به تب BI
      this.$watch("activeTab", (tab) => {
        if (tab === "bi") {
          this.$nextTick(() => {
            setTimeout(() => this._renderCharts(), 100);
          });
        }
        localStorage.setItem(CFG.TAB_STORAGE, tab);
      });

      // ذخیره تب
      const savedTab = localStorage.getItem(CFG.TAB_STORAGE);
      if (savedTab && this.tabs.find(t => t.id === savedTab)) {
        this.activeTab = savedTab;
      }
    },

    _loadPersistedSettings() {
      // دارک مود
      const dm = localStorage.getItem(CFG.DARK_MODE_STORAGE);
      this.darkMode = dm !== null ? dm === "true" : window.matchMedia("(prefers-color-scheme: dark)").matches;

      // کلید API
      this.apiKey = localStorage.getItem(CFG.API_KEY_STORAGE) || "";
    },

    // =========================================================================
    // §4 — بارگذاری داده (Data Loading)
    // =========================================================================

    async loadNews() {
      this.loading  = true;
      this.errorMsg = "";

      try {
        // Cache-busting اجباری
        const url  = `${CFG.NEWS_JSON_PATH}?t=${Date.now()}`;
        const resp = await fetch(url, { cache: "no-store" });

        if (!resp.ok) {
          throw new Error(`خطای سرور: HTTP ${resp.status}`);
        }

        const data = await resp.json();

        // بررسی نسخه schema
        if (data.schema_version !== CFG.SCHEMA_VERSION) {
          console.warn(`هشدار: schema_version متفاوت است (انتظار: ${CFG.SCHEMA_VERSION}، دریافت: ${data.schema_version})`);
        }

        this.news         = Array.isArray(data.news) ? data.news : [];
        this.stats        = data.statistics     || null;
        this.categoryMeta = data.category_meta  || {};
        this.lastUpdated  = data.last_updated   || "";

        this.applyFilters();

        // اگر تب BI فعال است، چارت‌ها را دوباره رندر کن
        if (this.activeTab === "bi") {
          this.$nextTick(() => setTimeout(() => this._renderCharts(), 100));
        }

        // ری‌رندر آیکون‌های Lucide
        this.$nextTick(() => {
          if (window.lucide) lucide.createIcons();
        });

      } catch (err) {
        this.errorMsg = `خطا در بارگذاری اخبار: ${err.message} — لطفاً «تلاش مجدد» را بزنید.`;
        console.error("[DOE] loadNews error:", err);
      } finally {
        this.loading = false;
      }
    },

    // =========================================================================
    // §5 — فیلترهای ۷ لایه (7-Layer Filter Engine)
    // =========================================================================

    applyFilters() {
      // debounce برای جستجوی متنی
      clearTimeout(this._filterTimer);
      this._filterTimer = setTimeout(() => this._doFilter(), CFG.FILTER_DEBOUNCE_MS);
    },

    _doFilter() {
      const { search, category, severity, province, stance, asset, timeRange } = this.filters;
      const nowTs   = Math.floor(Date.now() / 1000);
      const hours   = parseInt(timeRange, 10);
      const cutoffTs = hours > 0 ? nowTs - hours * 3600 : 0;

      const q = search.trim().toLowerCase();

      this.filteredNews = this.news.filter(a => {
        // فیلتر ۱: جستجوی متنی
        if (q) {
          const haystack = `${a.title} ${a.summary} ${a.agency} ${a.province} ${a.section}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        // فیلتر ۲: معاونت
        if (category && a.category !== category) return false;
        // فیلتر ۳: سطح بحران
        if (severity && a.severity !== severity) return false;
        // فیلتر ۴: استان
        if (province && a.province !== province) return false;
        // فیلتر ۵: جهت رسانه
        if (stance && a.stance !== stance) return false;
        // فیلتر ۶: کانون استراتژیک
        if (asset && a.strategic_asset !== asset) return false;
        // فیلتر ۷: بازه زمانی
        if (cutoffTs > 0 && a.timestamp < cutoffTs) return false;

        return true;
      });

      // ری‌رندر آیکون‌ها بعد از فیلتر
      this.$nextTick(() => {
        if (window.lucide) lucide.createIcons();
      });
    },

    resetFilters() {
      this.filters = {
        search:    "",
        category:  "",
        severity:  "",
        province:  "",
        stance:    "",
        asset:     "",
        timeRange: "0",
      };
      this._doFilter();
    },

    hasActiveFilters() {
      const f = this.filters;
      return f.search || f.category || f.severity || f.province ||
             f.stance || f.asset || f.timeRange !== "0";
    },

    // فیلتر سریع از اطلس بحران
    filterByAsset(assetName) {
      this.filters.asset = assetName;
      this.activeTab = "command";
      this._doFilter();
    },

    filterByProvince(provinceName) {
      this.filters.province = provinceName;
      this.activeTab = "command";
      this._doFilter();
    },

    // =========================================================================
    // §6 — محاسبات KPI و آمار (KPI & Statistics Computed Properties)
    // =========================================================================

    get criticalCount() {
      return this.stats?.critical_count ?? 0;
    },

    get warningCount() {
      return this.stats?.warning_count ?? 0;
    },

    get criticalMediaRate() {
      if (!this.stats || !this.stats.total) return 0;
      const c = this.stats.stance_breakdown?.critical_of_doe ?? 0;
      return Math.round((c / this.stats.total) * 100);
    },

    get redRoomNews() {
      return this.news.filter(a =>
        a.severity === "critical" || a.stance === "critical_of_doe"
      );
    },

    get provinceList() {
      const set = new Set(this.news.map(a => a.province).filter(Boolean));
      return Array.from(set).sort();
    },

    get assetList() {
      const set = new Set(
        this.news.map(a => a.strategic_asset).filter(Boolean)
      );
      return Array.from(set).sort();
    },

    get agencyList() {
      const breakdown = this.stats?.agency_breakdown ?? {};
      return Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
    },

    // آمار کانون‌های استراتژیک برای اطلس
    get strategicAssetStats() {
      const names = Object.keys(ASSET_EMOJI);
      return names.map(name => {
        const items = this.news.filter(a => a.strategic_asset === name);
        return {
          name,
          emoji:         ASSET_EMOJI[name] || "⭐",
          count:         items.length,
          criticalCount: items.filter(a => a.severity === "critical").length,
          warningCount:  items.filter(a => a.severity === "warning").length,
        };
      });
    },

    // آمار استان‌ها برای اطلس (۱۰ استان برتر)
    get provinceStats() {
      const counter = {};
      for (const a of this.news) {
        const p = a.province;
        if (!counter[p]) counter[p] = { name: p, count: 0, criticalCount: 0, warningCount: 0 };
        counter[p].count++;
        if (a.severity === "critical") counter[p].criticalCount++;
        if (a.severity === "warning")  counter[p].warningCount++;
      }
      return Object.values(counter)
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    },

    // =========================================================================
    // §7 — توابع کمکی نمایش (Display Helper Functions)
    // =========================================================================

    categoryLabel(key)  { return CATEGORY_LABELS[key]  || key; },
    severityLabel(key)  { return SEVERITY_LABELS[key]  || key; },
    stanceLabel(key)    { return STANCE_LABELS[key]    || key; },

    parseMarkdown(text) {
      if (!text) return "";
      try {
        return marked.parse(text, { breaks: true, gfm: true });
      } catch {
        return text.replace(/\n/g, "<br>");
      }
    },

    // =========================================================================
    // §8 — دارک مود (Dark Mode)
    // =========================================================================

    toggleDark() {
      this.darkMode = !this.darkMode;
      localStorage.setItem(CFG.DARK_MODE_STORAGE, String(this.darkMode));
      // ری‌رندر چارت‌ها با تم جدید
      if (this.activeTab === "bi") {
        this.$nextTick(() => setTimeout(() => this._renderCharts(), 150));
      }
    },

    // =========================================================================
    // §9 — مدیریت کلید API (API Key Management)
    // =========================================================================

    saveApiKey() {
      const key = (this.apiKeyInput || "").trim();
      if (!key) {
        alert("لطفاً یک کلید معتبر وارد کنید.");
        return;
      }
      if (!key.startsWith("AIza")) {
        const ok = confirm("کلید وارد‌شده با «AIza» شروع نمی‌شود. آیا مطمئن هستید؟");
        if (!ok) return;
      }
      this.apiKey      = key;
      this.apiKeyInput = "";
      localStorage.setItem(CFG.API_KEY_STORAGE, key);
      this.showApiModal = false;
    },

    clearApiKey() {
      if (!confirm("آیا از حذف کلید API مطمئن هستید؟")) return;
      this.apiKey      = "";
      this.apiKeyInput = "";
      localStorage.removeItem(CFG.API_KEY_STORAGE);
      this.showApiModal = false;
    },

    // =========================================================================
    // §10 — چارت‌های Chart.js (BI Dashboard Charts)
    // =========================================================================

    _renderCharts() {
      this._renderCategoryChart();
      this._renderProvinceChart();
      this._renderSeverityChart();
      this._renderStanceChart();
    },

    _destroyChart(id) {
      if (this._charts[id]) {
        try { this._charts[id].destroy(); } catch {}
        delete this._charts[id];
      }
    },

    _isDark() {
      return this.darkMode;
    },

    _chartTextColor() {
      return this._isDark() ? "#e2e8f0" : "#1e293b";
    },

    _chartGridColor() {
      return this._isDark() ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
    },

    // نمودار ۱: دونات — توزیع معاونت‌ها
    _renderCategoryChart() {
      const el = document.getElementById("chart-category");
      if (!el) return;
      this._destroyChart("category");

      const breakdown = this.stats?.category_breakdown ?? {};
      const labels    = Object.keys(CATEGORY_LABELS).map(k => CATEGORY_LABELS[k]);
      const data      = Object.keys(CATEGORY_LABELS).map(k => breakdown[k] || 0);
      const colors    = Object.keys(CATEGORY_LABELS).map(k => CATEGORY_COLORS[k]);

      this._charts["category"] = new Chart(el, {
        type: "doughnut",
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: colors,
            borderColor:     this._isDark() ? "#1e293b" : "#ffffff",
            borderWidth:     3,
            hoverOffset:     8,
          }],
        },
        options: {
          responsive:          true,
          maintainAspectRatio: false,
          animation:           { duration: CFG.CHART_ANIMATE_MS },
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color:    this._chartTextColor(),
                font:     { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 12 },
                padding:  12,
                boxWidth: 14,
              },
            },
            tooltip: {
              callbacks: {
                label: ctx => ` ${ctx.label}: ${ctx.parsed} خبر`,
              },
              bodyFont:  { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
              titleFont: { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
            },
          },
        },
      });
    },

    // نمودار ۲: میله افقی — ۱۰ استان برتر
    _renderProvinceChart() {
      const el = document.getElementById("chart-province");
      if (!el) return;
      this._destroyChart("province");

      const topProvinces = this.stats?.top_provinces ?? {};
      const entries = typeof topProvinces === "object" && !Array.isArray(topProvinces)
        ? Object.entries(topProvinces).slice(0, 10)
        : (Array.isArray(topProvinces) ? topProvinces.map(p => [p.province, p.count]) : []);

      const labels = entries.map(([k]) => k);
      const data   = entries.map(([, v]) => v);

      this._charts["province"] = new Chart(el, {
        type: "bar",
        data: {
          labels,
          datasets: [{
            label:           "تعداد اخبار",
            data,
            backgroundColor: "rgba(14,165,233,0.75)",
            borderColor:     "rgba(14,165,233,1)",
            borderWidth:     1,
            borderRadius:    6,
          }],
        },
        options: {
          indexAxis:           "y",
          responsive:          true,
          maintainAspectRatio: false,
          animation:           { duration: CFG.CHART_ANIMATE_MS },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: ctx => ` ${ctx.parsed.x} خبر` },
              bodyFont:  { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
            },
          },
          scales: {
            x: {
              grid:  { color: this._chartGridColor() },
              ticks: { color: this._chartTextColor(), font: { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 11 } },
            },
            y: {
              grid:  { color: "transparent" },
              ticks: { color: this._chartTextColor(), font: { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 12 } },
            },
          },
        },
      });
    },

    // نمودار ۳: میله انباشته — ماتریس بحران معاونت‌ها
    _renderSeverityChart() {
      const el = document.getElementById("chart-severity");
      if (!el) return;
      this._destroyChart("severity");

      const catKeys   = Object.keys(CATEGORY_LABELS);
      const catLabels = catKeys.map(k => CATEGORY_LABELS[k]);

      const criticalData = catKeys.map(k =>
        this.news.filter(a => a.category === k && a.severity === "critical").length
      );
      const warningData = catKeys.map(k =>
        this.news.filter(a => a.category === k && a.severity === "warning").length
      );
      const normalData = catKeys.map(k =>
        this.news.filter(a => a.category === k && a.severity === "normal").length
      );

      this._charts["severity"] = new Chart(el, {
        type: "bar",
        data: {
          labels: catLabels,
          datasets: [
            {
              label:           "🔴 بحران قرمز",
              data:            criticalData,
              backgroundColor: "rgba(239,68,68,0.82)",
              borderColor:     "rgba(239,68,68,1)",
              borderWidth:     1,
              borderRadius:    4,
            },
            {
              label:           "🟠 هشدار نارنجی",
              data:            warningData,
              backgroundColor: "rgba(249,115,22,0.75)",
              borderColor:     "rgba(249,115,22,1)",
              borderWidth:     1,
              borderRadius:    4,
            },
            {
              label:           "🟢 رصد عادی",
              data:            normalData,
              backgroundColor: "rgba(34,197,94,0.65)",
              borderColor:     "rgba(34,197,94,1)",
              borderWidth:     1,
              borderRadius:    4,
            },
          ],
        },
        options: {
          responsive:          true,
          maintainAspectRatio: false,
          animation:           { duration: CFG.CHART_ANIMATE_MS },
          plugins: {
            legend: {
              position: "top",
              labels: {
                color: this._chartTextColor(),
                font:  { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 12 },
              },
            },
            tooltip: {
              bodyFont:  { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
              titleFont: { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
            },
          },
          scales: {
            x: {
              stacked: true,
              grid:    { color: this._chartGridColor() },
              ticks:   { color: this._chartTextColor(), font: { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 10 } },
            },
            y: {
              stacked: true,
              grid:    { color: this._chartGridColor() },
              ticks:   { color: this._chartTextColor(), font: { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 11 } },
            },
          },
        },
      });
    },

    // نمودار ۴: دونات — جهت‌گیری رسانه
    _renderStanceChart() {
      const el = document.getElementById("chart-stance");
      if (!el) return;
      this._destroyChart("stance");

      const breakdown = this.stats?.stance_breakdown ?? {};
      const data = [
        breakdown.critical_of_doe || 0,
        breakdown.positive_action || 0,
        breakdown.neutral_report  || 0,
      ];

      this._charts["stance"] = new Chart(el, {
        type: "pie",
        data: {
          labels: ["⚠️ نقد عملکرد سازمان", "✅ اقدام مثبت", "📋 گزارش عادی"],
          datasets: [{
            data,
            backgroundColor: [
              "rgba(239,68,68,0.82)",
              "rgba(34,197,94,0.80)",
              "rgba(148,163,184,0.75)",
            ],
            borderColor: this._isDark() ? "#1e293b" : "#ffffff",
            borderWidth: 3,
            hoverOffset: 8,
          }],
        },
        options: {
          responsive:          true,
          maintainAspectRatio: false,
          animation:           { duration: CFG.CHART_ANIMATE_MS },
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color:    this._chartTextColor(),
                font:     { family: "Vazirmatn FD, Vazirmatn, Tahoma", size: 12 },
                padding:  12,
                boxWidth: 14,
              },
            },
            tooltip: {
              callbacks: {
                label: ctx => {
                  const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
                  const pct   = total ? Math.round(ctx.parsed / total * 100) : 0;
                  return ` ${ctx.label}: ${ctx.parsed} خبر (${pct}٪)`;
                },
              },
              bodyFont:  { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
              titleFont: { family: "Vazirmatn FD, Vazirmatn, Tahoma" },
            },
          },
        },
      });
    },

    // =========================================================================
    // §11 — موتور هوش مصنوعی: Gemini 2.0 Flash
    // =========================================================================

    // ── تابع پایه: ارسال درخواست به Gemini API ──────────────────────────────
    async _callGemini(systemPrompt, userContent) {
      if (!this.apiKey) {
        this.errorMsg = "کلید Gemini API تنظیم نشده است. دکمه «کلید هوش مصنوعی» را بزنید.";
        return null;
      }

      const url         = `${CFG.GEMINI_ENDPOINT}?key=${this.apiKey}`;
      const controller  = new AbortController();
      const timer       = setTimeout(() => controller.abort(), CFG.GEMINI_TIMEOUT_MS);

      const payload = {
        system_instruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: userContent,
        generationConfig: {
          temperature:     CFG.TEMPERATURE,
          maxOutputTokens: CFG.MAX_OUTPUT_TOKENS,
          topP:            CFG.TOP_P,
          topK:            CFG.TOP_K,
        },
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT",        threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH",       threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        ],
      };

      try {
        const resp = await fetch(url, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify(payload),
          signal:  controller.signal,
        });

        clearTimeout(timer);

        if (!resp.ok) {
          const errBody = await resp.json().catch(() => ({}));
          const msg = errBody?.error?.message || `HTTP ${resp.status}`;
          throw new Error(msg);
        }

        const data = await resp.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error("پاسخ خالی از Gemini API دریافت شد.");
        return text;

      } catch (err) {
        clearTimeout(timer);
        if (err.name === "AbortError") {
          throw new Error("درخواست به دلیل تجاوز از ۳۰ ثانیه لغو شد. دوباره تلاش کنید.");
        }
        throw err;
      }
    },

    // ── موتور ۱: بولتن ۲۴h ویژه هیئت دولت ─────────────────────────────────
    async generateCabinetBriefing() {
      if (!this.apiKey) { this.showApiModal = true; return; }

      this.showAiModal  = true;
      this.aiLoading    = true;
      this.aiOutput     = "";
      this.aiModalTitle = "🎯 بولتن ۲۴ ساعته ویژه هیئت دولت";
      this.aiModalType  = "cabinet";

      try {
        const nowTs    = Math.floor(Date.now() / 1000);
        const news24h  = this.news.filter(a => nowTs - a.timestamp <= CFG.TWENTY_FOUR_H);
        const critical = news24h.filter(a => a.severity === "critical");
        const warning  = news24h.filter(a => a.severity === "warning");
        const critical_doe = news24h.filter(a => a.stance === "critical_of_doe");

        const ctx = this._buildNewsContext(news24h, 25);

        const systemPrompt = `تو دستیار هوشمند رئیس سازمان حفاظت محیط زیست جمهوری اسلامی ایران هستی.
وظیفه‌ات نوشتن بولتن محرمانه‌ای است که هر دو هفته یک‌بار به هیئت دولت ارائه می‌شود.
سبک نوشتاری: رسمی، دقیق، مختصر، مبتنی بر داده.
همه متن را به فارسی روان بنویس. از اعداد فارسی استفاده کن.`;

        const userMsg = `با توجه به اخبار زیر، بولتن ۲۴ ساعته ویژه هیئت دولت را در ۴ بخش مشخص بنویس:

**اطلاعات کلی:**
- کل اخبار ۲۴ ساعت: ${news24h.length}
- بحران سطح قرمز: ${critical.length}
- هشدار سطح نارنجی: ${warning.length}
- نقد عملکرد سازمان: ${critical_doe.length}
- سطح DEFCON: ${this.stats?.defcon_level} — ${this.stats?.defcon_label}

**اخبار ۲۴ ساعت اخیر:**
${ctx}

---

بولتن را در قالب زیر بنویس:

## 🎯 بخش اول: خلاصه اجرایی برای هیئت دولت
(۳-۵ جمله کلیدی که وزرا باید بدانند)

## 🚨 بخش دوم: ماتریس بحران
(جدول بحران‌های فعال با ستون‌های: موضوع | استان | شدت | اقدام فوری)

## 📡 بخش سوم: رصد رسانه‌ای و افکار عمومی
(تحلیل موضع رسانه‌ها نسبت به عملکرد سازمان، انتقادات اصلی، پیشنهاد پاسخ‌گویی)

## ⚡ بخش چهارم: پیش‌نویس مصوبه پیشنهادی
(یک مصوبه کوتاه و اجرایی برای جلسه هیئت دولت بر اساس فوری‌ترین بحران)`;

        const result = await this._callGemini(systemPrompt, [{ role: "user", parts: [{ text: userMsg }] }]);
        this.aiOutput = result;

      } catch (err) {
        this.aiOutput = `**خطا در تولید بولتن:**\n\n${err.message}`;
      } finally {
        this.aiLoading = false;
        this.$nextTick(() => { if (window.lucide) lucide.createIcons(); });
      }
    },

    // ── موتور ۲: دستور اداری استانی ─────────────────────────────────────────
    async generateProvincialDirective(article) {
      if (!this.apiKey) { this.showApiModal = true; return; }

      this.showAiModal  = true;
      this.aiLoading    = true;
      this.aiOutput     = "";
      this.aiModalTitle = `📋 دستور اداری به مدیرکل استان ${article.province}`;
      this.aiModalType  = "directive";

      try {
        const systemPrompt = `تو دستیار حقوقی رئیس سازمان حفاظت محیط زیست جمهوری اسلامی ایران هستی.
وظیفه‌ات نوشتن نامه‌های اداری رسمی است که از ستاد مرکزی به مدیران کل استانی ارسال می‌شود.
نامه باید دارای: مقدمه، شرح موضوع، ماده قانونی استنادی، دستور اقدام با بازه زمانی دقیق (۲۴/۴۸/۷۲ ساعت)،
دستور اعزام یگان حفاظت در صورت نیاز، و درخواست گزارش باشد.
سبک: رسمی اداری فارسی. از شماره‌گذاری بندها استفاده کن.`;

        const userMsg = `بر اساس خبر زیر، نامه دستور اداری رسمی را بنویس:

**عنوان خبر:** ${article.title}
**خلاصه:** ${article.summary}
**استان:** ${article.province}
**خبرگزاری:** ${article.agency}
**معاونت مرتبط:** ${CATEGORY_LABELS_FULL[article.category] || article.category}
**سطح بحران:** ${SEVERITY_LABELS[article.severity] || article.severity} (امتیاز: ${article.crisis_score}/۱۰۰)
**جهت رسانه:** ${STANCE_LABELS[article.stance] || article.stance}
**تاریخ:** ${article.jalali_date}
${article.strategic_asset ? `**کانون استراتژیک:** ${article.strategic_asset}` : ""}

نامه اداری را با ساختار زیر بنویس:

**سرنامه:**
از: رئیس سازمان حفاظت محیط زیست کشور
به: مدیرکل محیط زیست استان ${article.province}
موضوع: ...
تاریخ: ...
شماره: ...

**متن نامه:**
(مقدمه → شرح موضوع → استناد قانونی → دستورالعمل اقدام با بازه زمانی → اعزام یگان → درخواست گزارش → امضا)`;

        const result = await this._callGemini(systemPrompt, [{ role: "user", parts: [{ text: userMsg }] }]);
        this.aiOutput = result;

      } catch (err) {
        this.aiOutput = `**خطا در تولید دستور اداری:**\n\n${err.message}`;
      } finally {
        this.aiLoading = false;
        this.$nextTick(() => { if (window.lucide) lucide.createIcons(); });
      }
    },

    // ── موتور ۳: جوابیه رسانه‌ای روابط عمومی ───────────────────────────────
    async generatePRResponse(article) {
      if (!this.apiKey) { this.showApiModal = true; return; }

      this.showAiModal  = true;
      this.aiLoading    = true;
      this.aiOutput     = "";
      this.aiModalTitle = `📣 جوابیه رسانه‌ای روابط عمومی`;
      this.aiModalType  = "pr";

      try {
        const systemPrompt = `تو مشاور ارشد روابط عمومی سازمان حفاظت محیط زیست جمهوری اسلامی ایران هستی.
وظیفه‌ات نوشتن جوابیه‌های رسانه‌ای برای انتشار در خبرگزاری‌هاست.
سبک: شفاف، پاسخگو، مستند، مبتنی بر عملکرد. از موضع دفاعی غیرعلمی پرهیز کن.
از انتقاد سازنده استقبال کن و اقدامات انجام‌شده را مستند بیان کن.`;

        const userMsg = `جوابیه رسانه‌ای مناسب برای خبر زیر را بنویس:

**عنوان خبر:** ${article.title}
**خلاصه:** ${article.summary}
**خبرگزاری منتشرکننده:** ${article.agency}
**جهت‌گیری رسانه:** ${STANCE_LABELS[article.stance] || article.stance}
**سطح بحران:** ${SEVERITY_LABELS[article.severity] || article.severity}
**استان:** ${article.province}
**تاریخ:** ${article.jalali_date}

جوابیه را در قالب زیر بنویس:

## اطلاعیه روابط عمومی سازمان حفاظت محیط زیست

**در پاسخ به:** [نام خبرگزاری] — [عنوان خبر]

**۱. تأیید یا توضیح رویداد**
(اگر خبر درست است، تأیید کن. اگر نادقیق است، با ادب اصلاح کن)

**۲. اقدامات انجام‌شده**
(آنچه سازمان انجام داده یا در دست اقدام است)

**۳. برنامه آینده**
(اقدامات پیشرو با بازه زمانی)

**۴. پیام به افکار عمومی**
(جمله‌بندی اطمینان‌بخش و پاسخگو)

روابط عمومی سازمان حفاظت محیط زیست کشور`;

        const result = await this._callGemini(systemPrompt, [{ role: "user", parts: [{ text: userMsg }] }]);
        this.aiOutput = result;

      } catch (err) {
        this.aiOutput = `**خطا در تولید جوابیه:**\n\n${err.message}`;
      } finally {
        this.aiLoading = false;
        this.$nextTick(() => { if (window.lucide) lucide.createIcons(); });
      }
    },

    // ── موتور ۴: کوپایلت تعاملی RAG ────────────────────────────────────────
    openCoPilot() {
      this.aiModalType  = "copilot";
      this.aiModalTitle = "🤖 کوپایلت هوشمند محیط زیست";
      this.showAiModal  = true;
      if (!this.aiOutput) {
        this.aiOutput = `**کوپایلت محیط زیست آماده است** 🌿\n\nمی‌توانید از دکمه‌های پرامپت آماده استفاده کنید یا سوال خود را بنویسید.`;
      }
    },

    async askCoPilot(question) {
      if (!question || !question.trim()) return;
      if (!this.apiKey) { this.showApiModal = true; return; }

      this.showAiModal  = true;
      this.aiLoading    = true;
      this.aiModalType  = "copilot";
      this.aiModalTitle = "🤖 کوپایلت هوشمند محیط زیست";
      this.copilotQuestion = "";

      const ctx = this._buildNewsContext(this.news, 20);

      const systemPrompt = `تو کوپایلت هوشمند سازمان حفاظت محیط زیست جمهوری اسلامی ایران هستی.
دسترسی به آخرین اخبار محیط زیستی کشور داری. پاسخ‌هایت باید:
- دقیق و مبتنی بر داده‌های ارائه‌شده باشد
- به فارسی روان و حرفه‌ای
- در صورت نیاز، پیشنهاد اقدام عملی بده
- اگر اطلاعات کافی نداری، صادقانه بگو

**اطلاعات جاری سامانه:**
- کل اخبار: ${this.news.length}
- بحران قرمز: ${this.criticalCount}
- سطح DEFCON: ${this.stats?.defcon_level} — ${this.stats?.defcon_label}
- آخرین رصد: ${this.lastUpdated}

**اخبار اخیر:**
${ctx}`;

      // افزودن پیام کاربر به تاریخچه
      this.copilotHistory.push({ role: "user", parts: [{ text: question }] });

      // برش تاریخچه
      if (this.copilotHistory.length > CFG.MAX_COPILOT_CTX) {
        this.copilotHistory = this.copilotHistory.slice(-CFG.MAX_COPILOT_CTX);
      }

      try {
        const result = await this._callGemini(systemPrompt, [...this.copilotHistory]);
        this.aiOutput = result;

        // افزودن پاسخ به تاریخچه
        this.copilotHistory.push({ role: "model", parts: [{ text: result }] });

      } catch (err) {
        this.aiOutput = `**خطای کوپایلت:**\n\n${err.message}`;
      } finally {
        this.aiLoading = false;
        this.$nextTick(() => { if (window.lucide) lucide.createIcons(); });
      }
    },

    // ── ساخت متن زمینه از اخبار ─────────────────────────────────────────────
    _buildNewsContext(articles, maxItems = 20) {
      return articles
        .slice(0, maxItems)
        .map((a, i) =>
          `${i + 1}. [${SEVERITY_LABELS[a.severity] || a.severity}] ${a.title}\n` +
          `   📡 ${a.agency} | 📍 ${a.province} | 🕐 ${a.jalali_date}\n` +
          `   ${a.summary ? a.summary.slice(0, 160) + "…" : "(بدون خلاصه)"}`
        )
        .join("\n\n");
    },

    // =========================================================================
    // §12 — کپی و پرینت خروجی AI
    // =========================================================================

    async copyAiOutput() {
      if (!this.aiOutput) return;
      try {
        // متن خالص (بدون Markdown)
        const plainText = this.aiOutput
          .replace(/#{1,6}\s+/g, "")
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/`(.*?)`/g, "$1")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

        await navigator.clipboard.writeText(plainText);
        this.copySuccess = true;
        setTimeout(() => { this.copySuccess = false; }, CFG.COPY_RESET_MS);
      } catch {
        // fallback برای مرورگرهای قدیمی
        const ta = document.createElement("textarea");
        ta.value = this.aiOutput;
        ta.style.position = "fixed";
        ta.style.opacity  = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        this.copySuccess = true;
        setTimeout(() => { this.copySuccess = false; }, CFG.COPY_RESET_MS);
      }
    },

    printAiOutput() {
      if (!this.aiOutput) return;

      const html = marked.parse(this.aiOutput, { breaks: true, gfm: true });
      const nowShort = new Date().toLocaleDateString("fa-IR", {
        year: "numeric", month: "long", day: "numeric",
        hour: "2-digit", minute: "2-digit",
      });

      const titleText = this.aiModalTitle
        .replace(/[🎯📋📣🤖]/g, "").trim();

      const printWindow = window.open("", "_blank", "width=900,height=700");
      if (!printWindow) {
        alert("مرورگر شما باز شدن پنجره را مسدود کرده. لطفاً popup را مجاز کنید.");
        return;
      }

      printWindow.document.write(`<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8"/>
<title>${titleText} — سازمان حفاظت محیط زیست</title>
<link rel="stylesheet" href="https://cdn.fontiran.com/v1/fonts/Vazirmatn/css/Vazirmatn-FD.css"/>
<style>
  *       { font-family: 'Vazirmatn FD', Vazirmatn, Tahoma, sans-serif; box-sizing: border-box; }
  body    { margin: 0; padding: 0; background: #fff; color: #1a1a1a; direction: rtl; }

  /* ── سربرگ رسمی ── */
  .letterhead {
    background: linear-gradient(135deg, #14532d 0%, #166534 50%, #15803d 100%);
    color: white;
    padding: 24px 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    border-bottom: 4px solid #4ade80;
  }
  .letterhead-logo {
    font-size: 48px; line-height: 1;
  }
  .letterhead-title {
    flex: 1;
    text-align: center;
  }
  .letterhead-title h1 {
    font-size: 18px; font-weight: 900;
    margin: 0 0 4px; letter-spacing: -0.5px;
  }
  .letterhead-title p {
    font-size: 12px; opacity: 0.85; margin: 0;
  }
  .letterhead-emblem {
    width: 60px; height: 60px;
    border: 2px solid rgba(255,255,255,0.4);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 28px; background: rgba(255,255,255,0.1);
  }

  /* ── نوار اطلاعات ── */
  .meta-bar {
    background: #f0fdf4;
    border-bottom: 1px solid #bbf7d0;
    padding: 10px 32px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    color: #166534;
  }
  .meta-bar strong { font-weight: 800; }

  /* ── نوار طبقه‌بندی ── */
  .classification-bar {
    background: #fef2f2;
    border-top: 2px solid #fecaca;
    border-bottom: 2px solid #fecaca;
    padding: 6px 32px;
    text-align: center;
    font-size: 11px;
    color: #991b1b;
    font-weight: 800;
    letter-spacing: 1px;
  }

  /* ── محتوای سند ── */
  .content {
    padding: 28px 40px;
    max-width: 800px;
    margin: 0 auto;
    line-height: 2;
    font-size: 13px;
  }
  .content h1 { font-size: 17px; font-weight: 900; margin: 24px 0 10px; color: #14532d; border-bottom: 2px solid #bbf7d0; padding-bottom: 6px; }
  .content h2 { font-size: 15px; font-weight: 800; margin: 20px 0 8px; color: #166534; }
  .content h3 { font-size: 14px; font-weight: 700; margin: 16px 0 6px; color: #15803d; }
  .content p  { margin: 8px 0; text-align: justify; }
  .content ul, .content ol { padding-right: 24px; margin: 8px 0; }
  .content li { margin: 4px 0; }
  .content blockquote {
    border-right: 4px solid #22c55e;
    background: #f0fdf4;
    padding: 10px 16px;
    margin: 10px 0;
    border-radius: 0 8px 8px 0;
    font-style: normal;
  }
  .content table {
    width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px;
  }
  .content th {
    background: #14532d; color: white;
    padding: 8px 12px; text-align: right; font-weight: 800;
  }
  .content td {
    padding: 7px 12px; border: 1px solid #d1fae5;
    vertical-align: top;
  }
  .content tr:nth-child(even) td { background: #f0fdf4; }
  .content strong { color: #dc2626; font-weight: 800; }
  .content code {
    background: #f1f5f9; padding: 2px 6px;
    border-radius: 4px; font-family: 'Courier New', monospace; font-size: 11px;
  }

  /* ── امضا ── */
  .signature-section {
    margin: 40px 40px 20px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-top: 1px dashed #d1d5db;
    padding-top: 20px;
    font-size: 11px;
    color: #6b7280;
  }
  .signature-box { text-align: center; }
  .signature-line {
    width: 160px; border-bottom: 1px solid #9ca3af;
    margin: 0 auto 8px; height: 36px;
  }

  /* ── فوتر ── */
  .footer {
    background: #f8fafc;
    border-top: 2px solid #e2e8f0;
    padding: 12px 32px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 10px;
    color: #94a3b8;
  }

  /* ── پرینت ── */
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none; }
    .letterhead { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>

<!-- سربرگ رسمی -->
<div class="letterhead">
  <div class="letterhead-logo">🌿</div>
  <div class="letterhead-title">
    <h1>جمهوری اسلامی ایران</h1>
    <h1>سازمان حفاظت محیط زیست کشور</h1>
    <p>مرکز فرماندهی، دیده‌بانی و هوش مصنوعی محیط زیست — doe.ir</p>
  </div>
  <div class="letterhead-emblem">🏛️</div>
</div>

<!-- نوار طبقه‌بندی -->
<div class="classification-bar">
  ⬛ محرمانه — صرفاً جهت استفاده داخلی سازمان ⬛
</div>

<!-- نوار متادیتا -->
<div class="meta-bar">
  <span>📋 <strong>موضوع:</strong> ${titleText}</span>
  <span>🕐 <strong>تاریخ تهیه:</strong> ${nowShort}</span>
  <span>🤖 <strong>تهیه‌شده توسط:</strong> Gemini 2.0 Flash</span>
</div>

<!-- محتوا -->
<div class="content">
  ${html}
</div>

<!-- امضا -->
<div class="signature-section">
  <div class="signature-box">
    <div class="signature-line"></div>
    <div>مدیر روابط عمومی</div>
    <div style="color:#9ca3af;font-size:10px">امضا و مهر</div>
  </div>
  <div style="text-align:center;color:#9ca3af;font-size:10px">
    <div>این سند توسط سامانه هوش مصنوعی تولید شده</div>
    <div>و پس از بررسی کارشناسی قابل استناد است</div>
  </div>
  <div class="signature-box">
    <div class="signature-line"></div>
    <div>رئیس سازمان حفاظت محیط زیست</div>
    <div style="color:#9ca3af;font-size:10px">امضا و مهر</div>
  </div>
</div>

<!-- فوتر -->
<div class="footer">
  <span>🌿 سازمان حفاظت محیط زیست جمهوری اسلامی ایران — doe.ir</span>
  <span>schema_version: 7.0 | Gemini 2.0 Flash | Python 3.12 + GitHub Actions</span>
  <span>تاریخ: ${nowShort}</span>
</div>

<script>
  window.onload = function() {
    setTimeout(function() { window.print(); }, 600);
  };
<\/script>
</body>
</html>`);

      printWindow.document.close();
    },

    // =========================================================================
    // §13 — خروجی CSV با BOM فارسی
    // =========================================================================

    exportCSV() {
      if (!this.filteredNews.length) {
        alert("هیچ خبری برای خروجی وجود ندارد. فیلترها را بررسی کنید.");
        return;
      }

      const headers = [
        "ردیف",
        "عنوان",
        "خلاصه",
        "خبرگزاری",
        "بخش",
        "معاونت",
        "استان",
        "کانون استراتژیک",
        "جهت رسانه",
        "امتیاز بحران",
        "سطح بحران",
        "تاریخ شمسی",
        "لینک",
      ];

      const escapeCell = (val) => {
        if (val === null || val === undefined) return "";
        const s = String(val).replace(/"/g, '""');
        return `"${s}"`;
      };

      const rows = this.filteredNews.map((a, i) => [
        i + 1,
        escapeCell(a.title),
        escapeCell(a.summary),
        escapeCell(a.agency),
        escapeCell(a.section),
        escapeCell(CATEGORY_LABELS_FULL[a.category] || a.category),
        escapeCell(a.province),
        escapeCell(a.strategic_asset || "—"),
        escapeCell(STANCE_LABELS[a.stance] || a.stance),
        a.crisis_score,
        escapeCell(SEVERITY_LABELS[a.severity] || a.severity),
        escapeCell(a.jalali_date),
        escapeCell(a.link),
      ].join(","));

      const csvContent = [headers.map(h => `"${h}"`).join(","), ...rows].join("\r\n");

      // UTF-8 BOM برای سازگاری با Excel فارسی
      const BOM        = "\uFEFF";
      const blob       = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });
      const url        = URL.createObjectURL(blob);
      const a          = document.createElement("a");

      const nowDate    = new Date().toLocaleDateString("fa-IR").replace(/\//g, "-");
      a.href           = url;
      a.download       = `doe-env-news-${nowDate}.csv`;
      a.style.display  = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

  }; // end return
} // end envApp
