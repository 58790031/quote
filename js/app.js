(function () {
  "use strict";

  const PRODUCTS = Array.isArray(window.JC_PRODUCTS) ? window.JC_PRODUCTS : [];
  const PRODUCT_META = window.JC_PRODUCT_META || {};
  const PRODUCT_BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]));
  const NAME_GROUPS = buildNameGroups();
  const NAME_GROUP_BY_NAME = new Map(NAME_GROUPS.map((group) => [group.name, group]));
  const DRAFT_KEY = "quotationPrint.draft.v1";
  const PAYLOAD_KEY = "quotationPrint.payload.v1";
  const DEMO_LINES = [
    { model: "JCXB-EPP-JZ-AS300T-15-01", qty: 60, price: 1350 },
    { model: "JCXB-EPP-JZ-AS500T-15-01", qty: 18, price: 1600 },
    { model: "JCXB-EPP-JZ-AS100T-15-01", qty: 25, price: 880 },
    { model: "JCXB-EPP-GJ-AS500T-15-01", qty: 100, price: 506 }
  ];

  const el = {
    resetBtn: document.getElementById("resetBtn"),
    libraryInfo: document.getElementById("libraryInfo"),
    quoteForm: document.getElementById("quoteForm"),
    quoteDate: document.getElementById("quoteDate"),
    quoteNumber: document.getElementById("quoteNumber"),
    seqInput: document.getElementById("seqInput"),
    totalNote: document.getElementById("totalNote"),
    itemBody: document.getElementById("itemBody"),
    addItemBtn: document.getElementById("addItemBtn"),
    itemCount: document.getElementById("itemCount"),
    totalDisplay: document.getElementById("totalDisplay"),
    generateBtn: document.getElementById("generateBtn"),
    variantDialog: document.getElementById("variantDialog"),
    variantTitle: document.getElementById("variantTitle"),
    variantSub: document.getElementById("variantSub"),
    variantSearch: document.getElementById("variantSearch"),
    variantList: document.getElementById("variantList"),
    variantClose: document.getElementById("variantClose"),
    productMenu: document.getElementById("productMenu"),
    toast: document.getElementById("toast")
  };

  let uidSeed = 1;
  let menuContext = null;
  let variantContext = null;
  let suppressProductMenuFocusUid = null;
  let toastTimer = 0;
  let toastHideTimer = 0;
  let draftSaveTimer = 0;

  const state = {
    party: {
      customerUnit: "",
      customerDept: "",
      contactName: "",
      customerPhone: "",
      senderDept: "民品市场部",
      senderName: "周琪",
      senderMobile: "18623209791"
    },
    date: localToday(),
    seq: "001",
    totalNote: "含运费",
    items: [createItem()]
  };

  init();

  /* =======================================================
     初始化与演示数据
     ======================================================= */

  function init() {
    const count = PRODUCT_META.count || PRODUCTS.length;
    el.libraryInfo.textContent = `产品库 ${count} 条`;
    if (!hasDemoParam()) {
      restoreDraft();
    }
    applyStateToInputs();
    updateNumberDisplay();
    renderItems();
    updateSummary();
    bindEvents();

    if (hasDemoParam()) {
      loadDemo();
    }
  }

  function hasDemoParam() {
    try {
      return new URLSearchParams(window.location.search).get("demo") === "1";
    } catch (error) {
      return false;
    }
  }

  function loadDemo() {
    state.party = {
      customerUnit: "演示客户单位",
      customerDept: "采购部",
      contactName: "张工",
      customerPhone: "028-8888 8888",
      senderDept: "民品市场部",
      senderName: "周琪",
      senderMobile: "18623209791"
    };
    state.date = localToday();
    state.seq = "001";
    state.totalNote = "含运费";

    const demoItems = [];
    DEMO_LINES.forEach(function (line) {
      const product = PRODUCTS.find((entry) => entry.model === line.model);
      if (!product) {
        return;
      }
      const item = createItem();
      item.productId = product.id;
      item.query = product.name;
      item.externalModel = product.model;
      item.externalSpec = product.spec;
      item.qty = String(line.qty);
      item.unitPrice = String(line.price);
      item.remark = defaultRemark(product);
      demoItems.push(item);
    });
    state.items = demoItems.length ? demoItems : [createItem()];
    applyStateToInputs();
    updateNumberDisplay();
    renderItems();
    updateSummary();
  }

  function applyStateToInputs() {
    document.querySelectorAll("[data-bind]").forEach(function (input) {
      const value = getByPath(state, input.dataset.bind);
      input.value = value == null ? "" : value;
      input.classList.remove("invalid");
    });
  }

  function snapshotDraft() {
    return {
      version: 1,
      party: {
        customerUnit: state.party.customerUnit || "",
        customerDept: state.party.customerDept || "",
        contactName: state.party.contactName || "",
        customerPhone: state.party.customerPhone || "",
        senderDept: state.party.senderDept || "",
        senderName: state.party.senderName || "",
        senderMobile: state.party.senderMobile || ""
      },
      date: state.date,
      seq: state.seq,
      totalNote: state.totalNote,
      items: state.items.map(function (item) {
        return {
          uid: item.uid,
          productId: item.productId,
          query: item.query,
          externalModel: item.externalModel,
          externalSpec: item.externalSpec,
          qty: item.qty,
          unitPrice: item.unitPrice,
          remark: item.remark
        };
      })
    };
  }

  function restoreDraft() {
    let raw = "";
    try {
      raw = sessionStorage.getItem(DRAFT_KEY) || "";
    } catch (error) {
      return;
    }
    if (!raw) {
      return;
    }
    let draft = null;
    try {
      draft = JSON.parse(raw);
    } catch (error) {
      clearStoredQuote();
      return;
    }
    if (!draft || draft.version !== 1 || !draft.party || typeof draft.party !== "object") {
      return;
    }

    state.party = {
      customerUnit: typeof draft.party.customerUnit === "string" ? draft.party.customerUnit : "",
      customerDept: typeof draft.party.customerDept === "string" ? draft.party.customerDept : "",
      contactName: typeof draft.party.contactName === "string" ? draft.party.contactName : "",
      customerPhone: typeof draft.party.customerPhone === "string" ? draft.party.customerPhone : "",
      senderDept: typeof draft.party.senderDept === "string" ? draft.party.senderDept : "民品市场部",
      senderName: typeof draft.party.senderName === "string" ? draft.party.senderName : "周琪",
      senderMobile: typeof draft.party.senderMobile === "string" ? draft.party.senderMobile : "18623209791"
    };
    state.date = /^\d{4}-\d{2}-\d{2}$/.test(String(draft.date || "")) ? String(draft.date) : localToday();
    state.seq = /^\d{1,3}$/.test(String(draft.seq || "")) ? String(draft.seq) : "001";
    state.totalNote = typeof draft.totalNote === "string" ? draft.totalNote : "含运费";

    const restoredItems = [];
    if (Array.isArray(draft.items)) {
      draft.items.forEach(function (rawItem) {
        if (!rawItem || typeof rawItem !== "object") {
          return;
        }
        const item = createItem();
        const uid = Number(rawItem.uid);
        if (Number.isInteger(uid) && uid > 0) {
          item.uid = uid;
        }
        item.productId = PRODUCT_BY_ID.has(rawItem.productId) ? rawItem.productId : null;
        item.query = typeof rawItem.query === "string" ? rawItem.query : "";
        item.externalModel = typeof rawItem.externalModel === "string" ? rawItem.externalModel : "";
        item.externalSpec = typeof rawItem.externalSpec === "string" ? rawItem.externalSpec : "";
        item.qty = rawItem.qty == null ? "1" : String(rawItem.qty);
        item.unitPrice = rawItem.unitPrice == null ? "" : String(rawItem.unitPrice);
        item.remark = typeof rawItem.remark === "string" ? rawItem.remark : "";
        restoredItems.push(item);
      });
    }
    state.items = restoredItems.length ? restoredItems : [createItem()];
    const maxUid = state.items.reduce(function (max, item) {
      return Math.max(max, item.uid);
    }, 0);
    uidSeed = Math.max(uidSeed, maxUid + 1);
  }

  function clearStoredQuote() {
    window.clearTimeout(draftSaveTimer);
    draftSaveTimer = 0;
    try {
      sessionStorage.removeItem(DRAFT_KEY);
      sessionStorage.removeItem(PAYLOAD_KEY);
    } catch (error) {
      /* 忽略浏览器存储不可用 */
    }
  }

  function storeQuotePayload(payload) {
    window.clearTimeout(draftSaveTimer);
    draftSaveTimer = 0;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(snapshotDraft()));
      sessionStorage.setItem(PAYLOAD_KEY, JSON.stringify(payload));
      return true;
    } catch (error) {
      return false;
    }
  }

  function scheduleDraftSave() {
    window.clearTimeout(draftSaveTimer);
    draftSaveTimer = window.setTimeout(function () {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(snapshotDraft()));
      } catch (error) {
        /* 浏览器存储不可用时不做处理 */
      }
    }, 250);
  }

  /* =======================================================
     数据与通用工具
     ======================================================= */

  function buildNameGroups() {
    const map = new Map();
    PRODUCTS.forEach(function (product) {
      if (!map.has(product.name)) {
        map.set(product.name, []);
      }
      map.get(product.name).push(product);
    });
    const groups = [];
    map.forEach(function (products, name) {
      groups.push({ name: name, products: products });
    });
    groups.sort(function (a, b) {
      return b.products.length - a.products.length || a.name.localeCompare(b.name, "zh-CN");
    });
    return groups;
  }

  function createItem() {
    return {
      uid: uidSeed++,
      productId: null,
      query: "",
      externalModel: "",
      externalSpec: "",
      qty: "1",
      unitPrice: "",
      remark: ""
    };
  }

  function localToday() {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function normalizeText(value) {
    return String(value == null ? "" : value)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function getByPath(object, path) {
    return path.split(".").reduce(function (current, key) {
      return current == null ? undefined : current[key];
    }, object);
  }

  function setByPath(object, path, value) {
    const keys = path.split(".");
    let current = object;
    for (let index = 0; index < keys.length - 1; index += 1) {
      current = current[keys[index]];
    }
    current[keys[keys.length - 1]] = value;
  }

  function money(value) {
    return Number(value).toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function compactMoney(value) {
    return Number(value).toLocaleString("zh-CN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
  }

  function priceOrDash(value) {
    return value == null || !Number.isFinite(Number(value)) ? "—" : compactMoney(value);
  }

  function defaultRemark(product) {
    if (!product) {
      return "";
    }
    return [product.color, product.note].filter(Boolean).join("；");
  }

  function selectedProduct(item) {
    return item.productId ? PRODUCT_BY_ID.get(item.productId) || null : null;
  }

  function findItem(uid) {
    return state.items.find(function (item) {
      return item.uid === uid;
    }) || null;
  }

  function getRow(uid) {
    return el.itemBody.querySelector(`tr[data-uid="${uid}"]`);
  }

  function itemQtyValue(item) {
    if (item.qty === "" || item.qty == null) {
      return null;
    }
    const value = Number(item.qty);
    return Number.isFinite(value) ? value : null;
  }

  function itemPriceValue(item) {
    if (item.unitPrice === "" || item.unitPrice == null) {
      return null;
    }
    const value = Number(item.unitPrice);
    return Number.isFinite(value) ? value : null;
  }

  function itemTotalCents(item) {
    const product = selectedProduct(item);
    const qty = itemQtyValue(item);
    const price = itemPriceValue(item);
    if (!product || qty == null || qty <= 0 || price == null || price < 0) {
      return null;
    }
    return Math.round(qty * price * 100);
  }

  function totalCents() {
    return state.items.reduce(function (sum, item) {
      return sum + (itemTotalCents(item) || 0);
    }, 0);
  }

  function selectedItems() {
    return state.items.filter(function (item) {
      return Boolean(selectedProduct(item));
    });
  }

  function priceLevel(item) {
    const product = selectedProduct(item);
    const price = itemPriceValue(item);
    if (!product || price == null || price < 0) {
      return "";
    }
    if (product.min != null && price < product.min) {
      return "low-min";
    }
    if (product.guide != null && price < product.guide) {
      return "low-guide";
    }
    return "";
  }

  function dateDigits(dateValue) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateValue || ""));
    return match ? `${match[1]}${match[2]}${match[3]}` : "________";
  }

  function dateLabel(dateValue) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateValue || ""));
    return match ? `${match[1]}年${match[2]}月${match[3]}日` : "";
  }

  function seqPadded(value) {
    let number = parseInt(String(value == null ? "" : value).replace(/\D/g, ""), 10);
    if (!Number.isFinite(number) || number < 1) {
      number = 1;
    }
    return String(Math.min(999, number)).padStart(3, "0");
  }

  function quoteNumber() {
    return `JC-BJ-${dateDigits(state.date)}${seqPadded(state.seq)}`;
  }

  function updateNumberDisplay() {
    el.quoteNumber.textContent = quoteNumber();
  }

  function updateSummary() {
    el.itemCount.textContent = String(selectedItems().length);
    el.totalDisplay.textContent = money(totalCents() / 100);
  }

  /* =======================================================
     产品录入表
     ======================================================= */

  function renderItems() {
    if (!state.items.length) {
      el.itemBody.innerHTML = emptyItemsHtml();
      return;
    }
    let serial = 0;
    el.itemBody.innerHTML = state.items.map(function (item) {
      const product = selectedProduct(item);
      if (product) {
        serial += 1;
      }
      return buildItemRowHtml(item, product ? serial : null);
    }).join("");
  }

  function emptyItemsHtml() {
    return `
      <tr class="empty-item-row">
        <td colspan="14">
          <div class="empty-items">
            <span class="empty-items-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0L12 12m0 0 8-4.5M12 12v9"/></svg>
            </span>
            <span>还没有产品，点击下方“增加产品”开始报价</span>
          </div>
        </td>
      </tr>`;
  }

  function buildItemRowHtml(item, serial) {
    const product = selectedProduct(item);
    const searchValue = product ? product.name : item.query;
    const externalDisabled = product ? "" : " disabled";
    return `
      <tr data-uid="${item.uid}">
        <td class="col-sn">${serial ? `<span class="sn-number">${serial}</span>` : '<span class="sn-empty">—</span>'}</td>
        <td class="col-name">
          <div class="product-search">
            <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
            <input type="text" class="prod-input" value="${escapeHtml(searchValue)}" placeholder="搜索产品名称/型号" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="productMenu" aria-label="产品名称搜索">
          </div>
        </td>
        <td class="col-int-model" data-cell="internalModel">${internalModelCellHtml(product)}</td>
        <td class="col-int-spec" data-cell="internalSpec">${internalSpecCellHtml(product)}</td>
        <td class="col-ext-model"><input type="text" class="ext-input ext-model-input" value="${escapeHtml(item.externalModel)}" maxlength="200" placeholder="外部型号" aria-label="外部型号"${externalDisabled}></td>
        <td class="col-ext-spec"><input type="text" class="ext-input ext-spec-input" value="${escapeHtml(item.externalSpec)}" maxlength="200" placeholder="外部规格" aria-label="外部规格"${externalDisabled}></td>
        <td class="col-qty"><input type="number" class="qty-input" value="${escapeHtml(item.qty)}" min="0" step="0.01" aria-label="数量"></td>
        <td class="col-unit" data-cell="unit">${unitCellHtml(product)}</td>
        <td class="col-min" data-cell="min">${priceRefHtml(product, "min")}</td>
        <td class="col-guide" data-cell="guide">${priceRefHtml(product, "guide")}</td>
        <td class="col-price"><div class="price-wrap" data-price-wrap>${priceInputHtml(item)}</div></td>
        <td class="col-total" data-cell="total">${rowTotalHtml(item)}</td>
        <td class="col-remark"><input type="text" class="remark-input" value="${escapeHtml(item.remark)}" maxlength="200" placeholder="选填" aria-label="备注"></td>
        <td class="col-action">
          <button type="button" class="icon-btn remove-item" title="删除本行" aria-label="删除此产品行">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>
          </button>
        </td>
      </tr>`;
  }

  function internalModelCellHtml(product) {
    if (!product) {
      return '<span class="meta-placeholder">选择产品后带出</span>';
    }
    const group = NAME_GROUP_BY_NAME.get(product.name);
    if (group && group.products.length > 1) {
      return `<button type="button" class="model-picked" data-action="change-model" title="点击更换型号：${escapeHtml(product.model)}"><span class="model-text">${escapeHtml(product.model)}</span><span class="change-model">更换</span></button>`;
    }
    return `<span class="model-static" title="${escapeHtml(product.model)}">${escapeHtml(product.model)}</span>`;
  }

  function internalSpecCellHtml(product) {
    if (!product) {
      return '<span class="no-price">—</span>';
    }
    return `<span title="${escapeHtml(product.spec)}">${escapeHtml(product.spec)}</span>`;
  }

  function unitCellHtml(product) {
    if (!product) {
      return '<span class="no-price">—</span>';
    }
    return escapeHtml(product.unit);
  }

  function priceRefHtml(product, kind) {
    if (!product || product[kind] == null) {
      return '<span class="no-price">—</span>';
    }
    const label = kind === "min" ? "最低价" : "指导价";
    return `<button type="button" class="price-ref" data-kind="${kind}" title="点击填入${label} ${money(product[kind])}">${money(product[kind])}</button>`;
  }

  function priceInputHtml(item) {
    const level = priceLevel(item);
    const flag = level
      ? `<span class="price-flag ${level}">${level === "low-min" ? "!" : "i"}</span>`
      : "";
    return `<input type="number" class="price-input" value="${escapeHtml(item.unitPrice)}" min="0" step="0.01" placeholder="填写单价" aria-label="单价">${flag}`;
  }

  function rowTotalHtml(item) {
    const cents = itemTotalCents(item);
    if (cents == null) {
      return '<span class="row-total is-empty">—</span>';
    }
    return `<span class="row-total">${money(cents / 100)}</span>`;
  }

  function updateSerials() {
    let serial = 0;
    state.items.forEach(function (item) {
      const row = getRow(item.uid);
      if (!row) {
        return;
      }
      const cell = row.querySelector(".col-sn");
      if (selectedProduct(item)) {
        serial += 1;
        cell.innerHTML = `<span class="sn-number">${serial}</span>`;
      } else {
        cell.innerHTML = '<span class="sn-empty">—</span>';
      }
    });
  }

  function syncProductCells(item, options) {
    options = options || {};
    const row = getRow(item.uid);
    if (!row) {
      return;
    }
    const product = selectedProduct(item);
    if (options.setSearch) {
      const searchInput = row.querySelector(".prod-input");
      if (searchInput) {
        searchInput.value = product ? product.name : item.query;
        searchInput.setAttribute("aria-expanded", "false");
      }
    }
    const extModelInput = row.querySelector(".ext-model-input");
    const extSpecInput = row.querySelector(".ext-spec-input");
    if (extModelInput) {
      extModelInput.disabled = !product;
    }
    if (extSpecInput) {
      extSpecInput.disabled = !product;
    }
    if (options.resetInputs) {
      if (extModelInput) {
        extModelInput.value = item.externalModel;
        extModelInput.classList.remove("invalid");
      }
      if (extSpecInput) {
        extSpecInput.value = item.externalSpec;
        extSpecInput.classList.remove("invalid");
      }
      const qtyInput = row.querySelector(".qty-input");
      const priceInput = row.querySelector(".price-input");
      const remarkInput = row.querySelector(".remark-input");
      if (qtyInput) {
        qtyInput.value = item.qty;
        qtyInput.classList.remove("invalid");
      }
      if (priceInput) {
        priceInput.value = item.unitPrice;
        priceInput.classList.remove("invalid");
      }
      if (remarkInput) {
        remarkInput.value = item.remark;
      }
    }
    setCellHtml(row, "internalModel", internalModelCellHtml(product));
    setCellHtml(row, "internalSpec", internalSpecCellHtml(product));
    setCellHtml(row, "unit", unitCellHtml(product));
    setCellHtml(row, "min", priceRefHtml(product, "min"));
    setCellHtml(row, "guide", priceRefHtml(product, "guide"));
    syncRowCalculations(item);
    if (options.updateSerials) {
      updateSerials();
    }
  }

  function setCellHtml(row, name, html) {
    const cell = row.querySelector(`[data-cell="${name}"]`);
    if (cell) {
      cell.innerHTML = html;
    }
  }

  function syncRowCalculations(item) {
    const row = getRow(item.uid);
    if (!row) {
      return;
    }
    const totalCell = row.querySelector('[data-cell="total"]');
    if (totalCell) {
      totalCell.innerHTML = rowTotalHtml(item);
    }
    const wrap = row.querySelector(".price-wrap");
    if (!wrap) {
      return;
    }
    const product = selectedProduct(item);
    const level = priceLevel(item);
    wrap.className = "price-wrap" + (level ? ` is-below-${level.replace("low-", "")}` : "");
    let flag = wrap.querySelector(".price-flag");
    if (level) {
      if (!flag) {
        flag = document.createElement("span");
        wrap.appendChild(flag);
      }
      flag.className = `price-flag ${level}`;
      flag.textContent = level === "low-min" ? "!" : "i";
      wrap.title = level === "low-min"
        ? `低于最低价（参考价 ${money(product.min)}）`
        : `低于指导价（参考价 ${money(product.guide)}）`;
    } else {
      if (flag) {
        flag.remove();
      }
      wrap.title = "";
    }
  }

  function selectProduct(uid, productId) {
    const item = findItem(uid);
    const product = PRODUCT_BY_ID.get(productId);
    if (!item || !product) {
      return;
    }
    item.productId = product.id;
    item.query = product.name;
    item.externalModel = product.model;
    item.externalSpec = product.spec;
    item.qty = "1";
    item.unitPrice = "";
    item.remark = defaultRemark(product);
    syncProductCells(item, { setSearch: true, resetInputs: true, updateSerials: true });
    updateSummary();
    focusExternalModel(uid);
    scheduleDraftSave();
  }

  function focusExternalModel(uid) {
    const row = getRow(uid);
    if (!row) {
      return;
    }
    const input = row.querySelector(".ext-model-input");
    if (input) {
      input.focus({ preventScroll: false });
      input.select();
    }
  }

  function addItem() {
    const item = createItem();
    state.items.push(item);
    renderItems();
    updateSummary();
    const row = getRow(item.uid);
    if (row) {
      row.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      const input = row.querySelector(".prod-input");
      if (input) {
        input.focus({ preventScroll: true });
      }
    }
    scheduleDraftSave();
  }

  function removeItem(uid) {
    const index = state.items.findIndex(function (item) {
      return item.uid === uid;
    });
    if (index < 0) {
      return;
    }
    state.items.splice(index, 1);
    renderItems();
    updateSummary();
    if (!state.items.length) {
      el.addItemBtn.focus({ preventScroll: true });
    }
    scheduleDraftSave();
  }

  function clearItemProduct(item, keepQuery) {
    item.productId = null;
    item.query = keepQuery;
    item.externalModel = "";
    item.externalSpec = "";
    item.qty = "1";
    item.unitPrice = "";
    item.remark = "";
  }

  /* =======================================================
     产品搜索下拉
     ======================================================= */

  function openProductMenu(item, input) {
    if (menuContext && menuContext.input !== input) {
      closeProductMenu();
    }
    menuContext = { uid: item.uid, input: input };
    input.setAttribute("aria-expanded", "true");
    el.productMenu.innerHTML = productMenuHtml(input.value);
    el.productMenu.hidden = false;
    el.productMenu.scrollTop = 0;
    positionProductMenu();
  }

  function closeProductMenu() {
    if (!menuContext) {
      el.productMenu.hidden = true;
      return;
    }
    menuContext.input.setAttribute("aria-expanded", "false");
    menuContext = null;
    el.productMenu.hidden = true;
  }

  function positionProductMenu() {
    if (!menuContext) {
      return;
    }
    const input = menuContext.input;
    const menu = el.productMenu;
    const rect = input.getBoundingClientRect();
    const margin = 12;
    const gap = 6;
    const width = Math.min(Math.max(rect.width, 380), 500, window.innerWidth - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    const below = window.innerHeight - rect.bottom - margin - gap;
    const above = rect.top - margin - gap;
    const placeAbove = below < 260 && above > below;
    const maxHeight = Math.min(430, Math.max(140, placeAbove ? above : below));

    menu.style.width = `${width}px`;
    menu.style.left = `${left}px`;
    menu.style.maxHeight = `${maxHeight}px`;
    if (placeAbove) {
      menu.style.top = "auto";
      menu.style.bottom = `${window.innerHeight - rect.top + gap}px`;
    } else {
      menu.style.top = `${rect.bottom + gap}px`;
      menu.style.bottom = "auto";
    }
  }

  function productMenuHtml(query) {
    const q = normalizeText(query);
    const groupMatches = q
      ? NAME_GROUPS.filter(function (group) {
          return normalizeText(group.name).includes(q);
        })
      : NAME_GROUPS;
    let variantMatches = [];
    if (q) {
      variantMatches = PRODUCTS.filter(function (product) {
        return normalizeText([product.model, product.spec, product.code, product.color, product.note].filter(Boolean).join(" ")).includes(q);
      }).slice(0, 31);
    }

    if (!groupMatches.length && !variantMatches.length) {
      return '<div class="menu-empty">未找到匹配的产品名称或型号。<br>请检查关键词，例如“尖锥吸波材料”或“JZ-AS500”。</div>';
    }

    const parts = [];
    if (groupMatches.length) {
      parts.push(
        `<div class="menu-section-title">产品名称<span>${q ? `${groupMatches.length} 个匹配` : `共 ${NAME_GROUPS.length} 个`}</span></div>`
      );
      groupMatches.forEach(function (group) {
        const groupIndex = NAME_GROUPS.indexOf(group);
        parts.push(`
          <button type="button" class="menu-item menu-group" role="option" data-menu-kind="group" data-group-index="${groupIndex}">
            <span class="menu-main"><strong>${escapeHtml(group.name)}</strong><span class="menu-count">${group.products.length} 个型号</span></span>
            <span class="menu-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></span>
            <span class="menu-sub">${escapeHtml(priceRangeLabel(group))}</span>
          </button>`);
      });
    }

    if (q && variantMatches.length) {
      parts.push(
        `<div class="menu-section-title">匹配的型号 / 规格<span>${variantMatches.length === 31 ? "仅显示前 30 个" : `${variantMatches.length} 个`}</span></div>`
      );
      variantMatches.slice(0, 30).forEach(function (product) {
        parts.push(`
          <button type="button" class="menu-item menu-variant" role="option" data-menu-kind="product" data-pid="${escapeHtml(product.id)}">
            <span class="menu-main"><strong>${escapeHtml(product.name)}</strong>${product.color ? `<span class="menu-tag">${escapeHtml(product.color)}</span>` : ""}</span>
            <span class="menu-price"><small>最低 / 指导</small>${priceOrDash(product.min)} / ${priceOrDash(product.guide)}</span>
            <span class="menu-sub is-variant">${escapeHtml(product.model)} · ${escapeHtml(product.spec)}</span>
          </button>`);
      });
    }
    return parts.join("");
  }

  function priceRangeLabel(group) {
    const guides = group.products
      .map(function (product) { return product.guide; })
      .filter(function (value) { return value != null; });
    if (!guides.length) {
      return "指导价待维护";
    }
    const min = Math.min.apply(null, guides);
    const max = Math.max.apply(null, guides);
    return min === max
      ? `指导价 ¥${compactMoney(min)}`
      : `指导价 ¥${compactMoney(min)} – ¥${compactMoney(max)}`;
  }

  function chooseMenuProduct(productId) {
    if (!menuContext) {
      return;
    }
    const uid = menuContext.uid;
    closeProductMenu();
    selectProduct(uid, productId);
  }

  /* =======================================================
     型号选择弹窗
     ======================================================= */

  function openVariantDialog(uid, group) {
    if (!group || !group.products.length) {
      return;
    }
    variantContext = {
      uid: uid,
      group: group,
      results: group.products.slice()
    };
    el.variantTitle.textContent = group.name;
    el.variantSub.textContent = `共 ${group.products.length} 个型号规格，请选择与客户需求一致的一款。`;
    el.variantSearch.value = "";
    renderVariantList();
    if (typeof el.variantDialog.showModal === "function") {
      if (!el.variantDialog.open) {
        el.variantDialog.showModal();
      }
    } else {
      el.variantDialog.setAttribute("open", "");
    }
    window.setTimeout(function () {
      el.variantSearch.focus();
      el.variantSearch.select();
    }, 0);
  }

  function closeVariantDialog() {
    if (typeof el.variantDialog.close === "function") {
      if (el.variantDialog.open) {
        el.variantDialog.close();
      }
    } else {
      el.variantDialog.removeAttribute("open");
    }
  }

  function renderVariantList() {
    if (!variantContext) {
      return;
    }
    const q = normalizeText(el.variantSearch.value);
    const results = variantContext.group.products.filter(function (product) {
      if (!q) {
        return true;
      }
      return normalizeText([product.model, product.spec, product.code, product.color, product.note].filter(Boolean).join(" ")).includes(q);
    });
    variantContext.results = results;
    el.variantList.innerHTML = `
      <div class="variant-head">
        <span>型号</span><span>规格</span><span>颜色 / 说明</span><span>最低价</span><span>指导价</span><span></span>
      </div>
      ${results.length
        ? results.map(function (product) {
            return `
              <button type="button" class="variant-item" data-pid="${escapeHtml(product.id)}" title="选择该型号">
                <span class="v-model">${escapeHtml(product.model)}</span>
                <span class="v-spec">${escapeHtml(product.spec || "—")}</span>
                <span class="v-meta">${escapeHtml([product.color, product.note].filter(Boolean).join(" · ") || "—")}</span>
                <span class="v-price v-price-min"><small>最低价</small>${priceOrDash(product.min)}</span>
                <span class="v-price v-price-guide"><small>指导价</small>${priceOrDash(product.guide)}</span>
                <span class="v-choose">选择</span>
              </button>`;
          }).join("")
        : '<div class="variant-empty">没有符合筛选条件的型号，请调整关键词。</div>'}
    `;
    if (variantContext) {
      el.variantSub.textContent = q
        ? `筛选出 ${results.length} 个型号规格，请选择与客户需求一致的一款。`
        : `共 ${variantContext.group.products.length} 个型号规格，请选择与客户需求一致的一款。`;
    }
  }

  function chooseVariant(productId) {
    if (!variantContext) {
      return;
    }
    const uid = variantContext.uid;
    variantContext = null;
    closeVariantDialog();
    selectProduct(uid, productId);
  }

  /* =======================================================
     校验、生成与 PDF 输出
     ======================================================= */

  function clearValidation() {
    el.quoteForm.querySelectorAll(".invalid").forEach(function (node) {
      node.classList.remove("invalid");
    });
  }

  function validateForExport() {
    clearValidation();
    const errors = [];
    let firstInvalid = null;

    function fail(node, message) {
      if (node) {
        node.classList.add("invalid");
        if (!firstInvalid) {
          firstInvalid = node;
        }
      }
      errors.push(message);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(state.date)) {
      fail(el.quoteDate, "请选择有效的报价日期。");
    }

    const selected = selectedItems();
    if (!selected.length) {
      const firstSearch = el.itemBody.querySelector(".prod-input");
      errors.push("请至少添加一项产品，并选择对应的型号规格。");
      if (firstSearch) {
        firstSearch.classList.add("invalid");
        firstInvalid = firstInvalid || firstSearch;
      }
    }

    state.items.forEach(function (item, index) {
      const row = getRow(item.uid);
      if (!row) {
        return;
      }
      const product = selectedProduct(item);
      if (!product) {
        if (item.query.trim()) {
          fail(row.querySelector(".prod-input"), `第 ${index + 1} 行：请输入完整产品名称，并从下拉列表中选择型号。`);
        }
        return;
      }

      if (!item.externalModel.trim()) {
        fail(row.querySelector(".ext-model-input"), `第 ${index + 1} 行：请填写外部型号。`);
      }
      if (!item.externalSpec.trim()) {
        fail(row.querySelector(".ext-spec-input"), `第 ${index + 1} 行：请填写外部规格。`);
      }

      const qty = itemQtyValue(item);
      if (qty == null || qty <= 0) {
        fail(row.querySelector(".qty-input"), `第 ${index + 1} 行：数量必须大于 0。`);
      }

      const price = itemPriceValue(item);
      if (price == null) {
        fail(row.querySelector(".price-input"), `第 ${index + 1} 行：请填写单价。`);
      } else if (price < 0) {
        fail(row.querySelector(".price-input"), `第 ${index + 1} 行：单价不能为负数。`);
      }
    });

    if (errors.length) {
      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: true });
        firstInvalid.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      showToast(`请检查标红的输入项：${errors[0]}${errors.length > 1 ? `（共 ${errors.length} 处）` : ""}`, "error");
      return false;
    }

    const belowMinimum = selected.filter(function (item) {
      return priceLevel(item) === "low-min";
    });
    if (belowMinimum.length) {
      const details = belowMinimum.slice(0, 5).map(function (item) {
        const product = selectedProduct(item);
        const price = itemPriceValue(item);
        return `· ${product.name}（${product.model}）单价 ¥${money(price)}，最低价 ¥${money(product.min)}`;
      }).join("\n");
      const more = belowMinimum.length > 5 ? `\n…另有 ${belowMinimum.length - 5} 项` : "";
      const confirmed = window.confirm(
        `以下 ${belowMinimum.length} 项产品的单价低于最低价：\n\n${details}${more}\n\n是否仍然生成打印页？`
      );
      if (!confirmed) {
        return false;
      }
    }
    return true;
  }

  function normalizeSeqForExport() {
    const normalized = seqPadded(state.seq);
    if (state.seq !== normalized) {
      state.seq = normalized;
      el.seqInput.value = normalized;
      updateNumberDisplay();
    }
  }

  function buildPayload() {
    return {
      number: quoteNumber(),
      date: state.date,
      dateText: dateLabel(state.date),
      seq: seqPadded(state.seq),
      customer: {
        unit: (state.party.customerUnit || "").trim(),
        dept: (state.party.customerDept || "").trim(),
        contact: (state.party.contactName || "").trim(),
        phone: (state.party.customerPhone || "").trim()
      },
      sender: {
        dept: (state.party.senderDept || "").trim(),
        name: (state.party.senderName || "").trim(),
        mobile: (state.party.senderMobile || "").trim()
      },
      totalNote: (state.totalNote || "").trim(),
      items: selectedItems().map(function (item) {
        const product = selectedProduct(item);
        return {
          name: product.name,
          model: item.externalModel.trim(),
          spec: item.externalSpec.trim(),
          qty: itemQtyValue(item),
          unit: product.unit,
          price: itemPriceValue(item),
          remark: (item.remark || "").trim()
        };
      })
    };
  }

  function showToast(message, type) {
    window.clearTimeout(toastTimer);
    window.clearTimeout(toastHideTimer);
    el.toast.textContent = message;
    el.toast.className = `toast toast-${type || "info"}`;
    el.toast.hidden = false;
    window.requestAnimationFrame(function () {
      el.toast.classList.add("show");
    });
    toastTimer = window.setTimeout(function () {
      el.toast.classList.remove("show");
      toastHideTimer = window.setTimeout(function () {
        el.toast.hidden = true;
      }, 220);
    }, type === "error" ? 5200 : 3400);
  }

  function openPrintPage() {
    normalizeSeqForExport();
    if (!validateForExport()) {
      return;
    }
    const payload = buildPayload();
    if (!storeQuotePayload(payload)) {
      showToast("当前浏览器无法保存打印页数据，请关闭无痕模式或更换浏览器后重试。", "error");
      return;
    }
    window.location.href = "quote.html";
  }

  /* =======================================================
     事件与状态
     ======================================================= */

  function bindEvents() {
    el.quoteForm.addEventListener("input", handleFormInput);
    el.quoteForm.addEventListener("change", handleFormInput);
    el.quoteForm.addEventListener("submit", function (event) {
      event.preventDefault();
    });
    el.seqInput.addEventListener("blur", normalizeSeqOnBlur);
    el.resetBtn.addEventListener("click", resetForm);
    el.addItemBtn.addEventListener("click", addItem);
    el.generateBtn.addEventListener("click", openPrintPage);

    el.itemBody.addEventListener("input", handleItemInput);
    el.itemBody.addEventListener("focusin", handleItemFocusIn);
    el.itemBody.addEventListener("click", handleItemClick);
    el.itemBody.addEventListener("keydown", handleItemKeyDown);

    el.productMenu.addEventListener("click", handleMenuClick);
    el.productMenu.addEventListener("keydown", handleMenuKeyDown);
    document.addEventListener("pointerdown", handleDocumentPointerDown, true);
    document.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", function () {
      closeProductMenu();
    });

    el.variantList.addEventListener("click", handleVariantClick);
    el.variantSearch.addEventListener("input", renderVariantList);
    el.variantSearch.addEventListener("keydown", handleVariantSearchKeyDown);
    el.variantClose.addEventListener("click", closeVariantDialog);
    el.variantDialog.addEventListener("click", function (event) {
      if (event.target === el.variantDialog) {
        closeVariantDialog();
      }
    });
    el.variantDialog.addEventListener("close", handleVariantDialogClose);
  }

  function handleFormInput(event) {
    const target = event.target;
    if (!target.matches || !target.matches("[data-bind]")) {
      return;
    }
    const path = target.dataset.bind;
    let value = target.value;
    if (path === "seq") {
      value = value.replace(/\D/g, "").slice(0, 3);
      if (target.value !== value) {
        target.value = value;
      }
    }
    setByPath(state, path, value);
    target.classList.remove("invalid");
    if (path === "date" || path === "seq") {
      updateNumberDisplay();
    }
    scheduleDraftSave();
  }

  function normalizeSeqOnBlur() {
    const normalized = seqPadded(state.seq);
    state.seq = normalized;
    el.seqInput.value = normalized;
    updateNumberDisplay();
    scheduleDraftSave();
  }

  function resetForm() {
    if (!window.confirm("确定清空当前填写的报价内容，重新开始一份报价吗？")) {
      return;
    }
    closeProductMenu();
    if (el.variantDialog.open) {
      variantContext = null;
      closeVariantDialog();
    }
    state.party = {
      customerUnit: "",
      customerDept: "",
      contactName: "",
      customerPhone: "",
      senderDept: "民品市场部",
      senderName: "周琪",
      senderMobile: "18623209791"
    };
    state.date = localToday();
    state.seq = "001";
    state.totalNote = "含运费";
    state.items = [createItem()];
    clearStoredQuote();
    applyStateToInputs();
    updateNumberDisplay();
    renderItems();
    updateSummary();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function markItemInputState(target) {
    target.classList.remove("invalid");
  }

  function handleItemInput(event) {
    const target = event.target;
    const row = target.closest ? target.closest("tr[data-uid]") : null;
    if (!row) {
      return;
    }
    const item = findItem(Number(row.dataset.uid));
    if (!item) {
      return;
    }
    markItemInputState(target);
    scheduleDraftSave();

    if (target.classList.contains("prod-input")) {
      const text = target.value;
      const product = selectedProduct(item);
      if (product && text !== product.name) {
        clearItemProduct(item, text);
        syncProductCells(item, { setSearch: false, resetInputs: true, updateSerials: true });
        updateSummary();
      } else if (!product) {
        item.query = text;
        syncProductCells(item, { setSearch: false, resetInputs: false });
        updateSummary();
      }
      openProductMenu(item, target);
      return;
    }

    if (target.classList.contains("ext-model-input")) {
      item.externalModel = target.value;
      return;
    }
    if (target.classList.contains("ext-spec-input")) {
      item.externalSpec = target.value;
      return;
    }
    if (target.classList.contains("qty-input")) {
      item.qty = target.value;
      syncRowCalculations(item);
      updateSummary();
      return;
    }
    if (target.classList.contains("price-input")) {
      item.unitPrice = target.value;
      syncRowCalculations(item);
      updateSummary();
      return;
    }
    if (target.classList.contains("remark-input")) {
      item.remark = target.value;
    }
  }

  function handleItemFocusIn(event) {
    const target = event.target;
    if (!target.classList || !target.classList.contains("prod-input")) {
      return;
    }
    const row = target.closest("tr[data-uid]");
    if (!row) {
      return;
    }
    const item = findItem(Number(row.dataset.uid));
    if (!item) {
      return;
    }
    if (suppressProductMenuFocusUid === item.uid) {
      suppressProductMenuFocusUid = null;
      return;
    }
    openProductMenu(item, target);
  }

  function handleItemClick(event) {
    const target = event.target;
    const removeButton = target.closest(".remove-item");
    if (removeButton) {
      const row = removeButton.closest("tr[data-uid]");
      if (row) {
        removeItem(Number(row.dataset.uid));
      }
      return;
    }
    const changeModelButton = target.closest('[data-action="change-model"]');
    if (changeModelButton) {
      const row = changeModelButton.closest("tr[data-uid]");
      const item = row ? findItem(Number(row.dataset.uid)) : null;
      const product = item ? selectedProduct(item) : null;
      const group = product ? NAME_GROUP_BY_NAME.get(product.name) : null;
      if (item && group) {
        closeProductMenu();
        openVariantDialog(item.uid, group);
      }
      return;
    }
    const priceButton = target.closest(".price-ref");
    if (priceButton) {
      const row = priceButton.closest("tr[data-uid]");
      const item = row ? findItem(Number(row.dataset.uid)) : null;
      const product = item ? selectedProduct(item) : null;
      if (item && product) {
        const kind = priceButton.dataset.kind;
        const value = product[kind];
        if (value != null) {
          item.unitPrice = String(value);
          const priceInput = row.querySelector(".price-input");
          if (priceInput) {
            priceInput.value = item.unitPrice;
            priceInput.classList.remove("invalid");
          }
          syncRowCalculations(item);
          updateSummary();
          scheduleDraftSave();
        }
      }
      return;
    }
    if (target.classList.contains("prod-input")) {
      const row = target.closest("tr[data-uid]");
      const item = row ? findItem(Number(row.dataset.uid)) : null;
      if (item && (!menuContext || menuContext.input !== target)) {
        openProductMenu(item, target);
      }
    }
  }

  function handleItemKeyDown(event) {
    const target = event.target;
    if (!target.classList || !target.classList.contains("prod-input")) {
      return;
    }
    if (event.isComposing || event.keyCode === 229) {
      return;
    }
    if (event.key === "Escape") {
      if (menuContext) {
        closeProductMenu();
        event.preventDefault();
      }
      return;
    }
    if (event.key === "Tab") {
      closeProductMenu();
      return;
    }
    if (event.key === "ArrowDown") {
      if (menuContext) {
        const firstItem = el.productMenu.querySelector(".menu-item");
        if (firstItem) {
          firstItem.focus();
          event.preventDefault();
        }
      }
      return;
    }
    if (event.key === "Enter") {
      if (menuContext) {
        const firstItem = el.productMenu.querySelector(".menu-item");
        if (firstItem) {
          event.preventDefault();
          firstItem.click();
        }
      }
    }
  }

  function handleMenuClick(event) {
    const menuItem = event.target.closest(".menu-item");
    if (!menuItem || !menuContext) {
      return;
    }
    const kind = menuItem.dataset.menuKind;
    const uid = menuContext.uid;
    if (kind === "product") {
      chooseMenuProduct(menuItem.dataset.pid);
      return;
    }
    if (kind === "group") {
      const group = NAME_GROUPS[Number(menuItem.dataset.groupIndex)];
      closeProductMenu();
      if (!group) {
        return;
      }
      if (group.products.length === 1) {
        selectProduct(uid, group.products[0].id);
      } else {
        openVariantDialog(uid, group);
      }
    }
  }

  function handleMenuKeyDown(event) {
    if (!menuContext) {
      return;
    }
    const items = Array.from(el.productMenu.querySelectorAll(".menu-item"));
    if (!items.length) {
      return;
    }
    const currentIndex = items.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length].focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      const uid = menuContext.uid;
      const input = menuContext.input;
      suppressProductMenuFocusUid = uid;
      closeProductMenu();
      input.focus({ preventScroll: true });
    } else if (event.key === "Tab") {
      closeProductMenu();
    }
  }

  function handleDocumentPointerDown(event) {
    if (!menuContext) {
      return;
    }
    if (el.productMenu.contains(event.target) || event.target === menuContext.input) {
      return;
    }
    closeProductMenu();
  }

  function handleScroll(event) {
    if (!menuContext) {
      return;
    }
    if (el.productMenu.contains(event.target)) {
      return;
    }
    window.requestAnimationFrame(function () {
      if (menuContext) {
        positionProductMenu();
      }
    });
  }

  function handleVariantClick(event) {
    const variantItem = event.target.closest(".variant-item");
    if (!variantItem) {
      return;
    }
    chooseVariant(variantItem.dataset.pid);
  }

  function handleVariantSearchKeyDown(event) {
    if (event.isComposing || event.keyCode === 229) {
      return;
    }
    if (event.key === "Enter" && variantContext && variantContext.results.length === 1) {
      event.preventDefault();
      chooseVariant(variantContext.results[0].id);
    }
  }

  function handleVariantDialogClose() {
    if (!variantContext) {
      return;
    }
    const uid = variantContext.uid;
    variantContext = null;
    const row = getRow(uid);
    if (row) {
      const input = row.querySelector(".prod-input");
      if (input) {
        suppressProductMenuFocusUid = uid;
        input.focus({ preventScroll: true });
      }
    }
  }
})();
