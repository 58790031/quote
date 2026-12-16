(function () {
  "use strict";

  const PAYLOAD_KEY = "quotationPrint.payload.v1";
  const TERMS_LINES = [
    "以上报价有效期30天，仅针对该项目，不作为其他项目的价格参考依据；",
    "具体货期请提前沟通；",
    "付款条款：单独协商；",
    "报价单位：人民币；",
    "税率：材料费用13%，"
  ];

  const el = {
    toolbar: document.querySelector(".quote-toolbar"),
    toolbarTitle: document.getElementById("toolbarTitle"),
    printBtn: document.getElementById("printBtn"),
    quoteContent: document.getElementById("quoteContent"),
    quotePaper: document.getElementById("quotePaper"),
    quoteStage: document.getElementById("quoteStage"),
    quoteMissing: document.getElementById("quoteMissing")
  };

  init();

  function init() {
    const payload = readPayload();
    if (!payload) {
      showMissing();
      return;
    }
    renderQuote(payload);
    fitPreview();
    bindEvents();
    waitForImages().then(function () {
      el.printBtn.disabled = false;
    });
  }

  function readPayload() {
    let raw = "";
    try {
      raw = sessionStorage.getItem(PAYLOAD_KEY) || "";
    } catch (error) {
      return null;
    }
    if (!raw) {
      return null;
    }
    let payload = null;
    try {
      payload = JSON.parse(raw);
    } catch (error) {
      return null;
    }
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.items) || !payload.items.length) {
      return null;
    }
    return payload;
  }

  function bindEvents() {
    el.printBtn.addEventListener("click", function () {
      window.print();
    });
    window.addEventListener("resize", fitPreview);
    window.addEventListener("orientationchange", fitPreview);
  }

  function fitPreview() {
    if (!el.quotePaper || !el.quoteStage) {
      return;
    }
    const style = window.getComputedStyle(el.quoteStage);
    const paddingLeft = parseFloat(style.paddingLeft) || 0;
    const paddingRight = parseFloat(style.paddingRight) || 0;
    const available = Math.max(1, el.quoteStage.clientWidth - paddingLeft - paddingRight);
    const scale = Math.min(1, available / 1123);
    el.quotePaper.style.setProperty("--fit-scale", String(scale));
  }

  function waitForImages() {
    const images = Array.from(el.quoteContent.querySelectorAll("img"));
    const waiters = images.map(function (image) {
      if (image.complete) {
        return Promise.resolve();
      }
      return new Promise(function (resolve) {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    });
    return Promise.all(waiters);
  }

  function renderQuote(payload) {
    const number = cleanText(payload.number);
    const dateText = cleanText(payload.dateText) || formatDateText(payload.date);
    const customer = payload.customer || {};
    const sender = payload.sender || {};
    const title = buildDocumentTitle(number, customer.unit);

    document.title = title;
    el.toolbarTitle.textContent = number
      ? `编号：${number}${cleanText(customer.unit) ? " · " + cleanText(customer.unit) : ""}`
      : "报价单打印页";

    const rows = payload.items.map(function (item, index) {
      return buildItemRow(item, index + 1);
    }).join("");
    const totalAmount = payload.items.reduce(function (sum, item) {
      return sum + itemRowTotal(item);
    }, 0);

    const terms = TERMS_LINES.map(function (line) {
      return escapeHtml(line);
    }).join("\n");

    el.quoteContent.innerHTML = `
      <table class="quote-table">
        <colgroup>
          <col class="col-sn">
          <col class="col-name">
          <col class="col-model">
          <col class="col-spec">
          <col class="col-qty">
          <col class="col-unit">
          <col class="col-price">
          <col class="col-total">
          <col class="col-remark">
        </colgroup>
        <thead>
          <tr class="header-row">
            <td class="logo-cell" colspan="3" rowspan="4">
              <img class="logo" src="assets/logo.png" alt="">
            </td>
            <td class="company-name" colspan="5">
              成都佳驰电子科技股份有限公司
              <img class="quote-seal" src="assets/seal.png" alt="">
            </td>
            <td class="meta">编号：${escapeHtml(number)}</td>
          </tr>
          <tr class="header-row">
            <td class="company-line company-address" colspan="5">地址（Add）：成都市郫都区新经济产业园南片区文明街西段 288 号</td>
            <td class="meta">日期：${escapeHtml(dateText)}</td>
          </tr>
          <tr class="header-row">
            <td class="company-line company-phone" colspan="5">电话（TEL）:+86-28-87928710&emsp;传真（FAX）:+86-28-63946800</td>
            <td class="meta"></td>
          </tr>
          <tr class="header-row">
            <td class="company-line" colspan="5">邮编（Zip Code）：610093</td>
            <td class="meta"></td>
          </tr>
          <tr>
            <td class="quote-title-cell" colspan="9">报价单</td>
          </tr>
          <tr>
            <th scope="col" class="column-head-cell">SN</th>
            <th scope="col" class="column-head-cell">名称</th>
            <th scope="col" class="column-head-cell">型号</th>
            <th scope="col" class="column-head-cell">规格(mm)</th>
            <th scope="col" class="column-head-cell">数量</th>
            <th scope="col" class="column-head-cell">单位</th>
            <th scope="col" class="column-head-cell">单价（人民币）</th>
            <th scope="col" class="column-head-cell">总价（人民币）</th>
            <th scope="col" class="column-head-cell">备注</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          <tr class="total-row">
            <td></td>
            <td></td>
            <td class="total-label" colspan="5">项目总报价（含税）</td>
            <td class="total-amount">${escapeHtml(formatMoney(totalAmount))}</td>
            <td class="total-note">${escapeHtml(cleanText(payload.totalNote))}</td>
          </tr>
          <tr class="terms-row">
            <td class="terms-cell" colspan="7">${terms}</td>
            <td class="confirm-cell" colspan="2">客户确认</td>
          </tr>
          <tr class="customer-row">
            <td class="label-cell" colspan="3">客户单位（The Customer）：</td>
            <td class="customer-name-cell" colspan="6">${escapeHtml(cleanText(customer.unit))}</td>
          </tr>
          <tr class="customer-row">
            <td class="label-cell" colspan="3">部门（Department）：</td>
            <td class="value-cell" colspan="3">${escapeHtml(cleanText(customer.dept))}</td>
            <td class="label-cell" colspan="2">发件部门（Dept.）：</td>
            <td class="sender-value">${escapeHtml(cleanText(sender.dept))}</td>
          </tr>
          <tr class="customer-row">
            <td class="label-cell" colspan="3">收件人（The Contact）：</td>
            <td class="value-cell" colspan="3">${escapeHtml(cleanText(customer.contact))}</td>
            <td class="label-cell" colspan="2">报价人（From）：</td>
            <td class="sender-value">${escapeHtml(cleanText(sender.name))}</td>
          </tr>
          <tr class="customer-row">
            <td class="label-cell" colspan="3">电话（TEL）：</td>
            <td class="value-cell" colspan="3">${escapeHtml(cleanText(customer.phone))}</td>
            <td class="label-cell" colspan="2">移动电话（Mobile）：</td>
            <td class="sender-value">${escapeHtml(cleanText(sender.mobile))}</td>
          </tr>
        </tbody>
      </table>`;
  }

  function buildItemRow(item, index) {
    const qty = Number(item.qty);
    const price = Number(item.price);
    const total = itemRowTotal(item);
    return `
      <tr class="data-row">
        <td class="col-sn">${index}</td>
        <td class="col-name">${escapeHtml(cleanText(item.name))}</td>
        <td class="col-model">${escapeHtml(cleanText(item.model))}</td>
        <td class="col-spec">${escapeHtml(cleanText(item.spec))}</td>
        <td class="col-qty">${escapeHtml(formatQuantity(qty))}</td>
        <td class="col-unit">${escapeHtml(cleanText(item.unit))}</td>
        <td class="col-price">${escapeHtml(formatMoney(price))}</td>
        <td class="col-total">${escapeHtml(formatMoney(total))}</td>
        <td class="col-remark">${escapeHtml(cleanText(item.remark))}</td>
      </tr>`;
  }

  function itemRowTotal(item) {
    const qty = Number(item.qty);
    const price = Number(item.price);
    if (!Number.isFinite(qty) || !Number.isFinite(price)) {
      return 0;
    }
    return qty * price;
  }

  function formatMoney(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(2) : "";
  }

  function formatQuantity(value) {
    if (!Number.isFinite(value)) {
      return "";
    }
    return String(Number(value.toFixed(2)));
  }

  function formatDateText(dateValue) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateValue || ""));
    return match ? `${match[1]}年${match[2]}月${match[3]}日` : "";
  }

  function buildDocumentTitle(number, customerUnit) {
    const safeNumber = cleanText(number) || "报价单";
    const unit = cleanText(customerUnit)
      .replace(/[\\/:*?"<>|\r\n\t]/g, "")
      .replace(/\s+/g, "")
      .trim();
    return `${safeNumber}${unit ? `_${unit}` : ""}_报价单`;
  }

  function cleanText(value) {
    return value == null ? "" : String(value).trim();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function showMissing() {
    document.title = "报价单打印页";
    el.toolbar.hidden = true;
    el.quoteStage.hidden = true;
    el.quoteMissing.hidden = false;
    el.printBtn.disabled = true;
  }
})();
