/* ============================================================
   캠퍼스 계산기 — app.js
   3 calculators, no dependencies, everything runs in this browser.
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- helpers ---------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var won = function (n) {
    if (!isFinite(n)) return "0원";
    return Math.round(n).toLocaleString("ko-KR") + "원";
  };
  var manwon = function (n) {
    var v = n / 10000;
    var s = (Math.round(v * 10) / 10).toLocaleString("ko-KR");
    return s + "만원";
  };
  var clamp = function (n, min, max) { return Math.min(max, Math.max(min, n)); };

  function digits(str) {
    return String(str == null ? "" : str).replace(/[^\d]/g, "");
  }
  function numFromInput(el) {
    var d = digits(el.value);
    return d ? parseInt(d, 10) : 0;
  }
  function formatMoneyInput(el) {
    var d = digits(el.value);
    if (!d) { el.value = ""; return; }
    // keep leading zeros away
    d = String(parseInt(d, 10));
    el.value = parseInt(d, 10).toLocaleString("ko-KR");
  }
  function bindMoneyInput(el, onChange) {
    el.addEventListener("input", function () {
      var pos = el.selectionStart;
      var hadComma = el.value.slice(0, pos).indexOf(",") !== -1;
      formatMoneyInput(el);
      // caret handling: park at end when commas were added
      if (hadComma) {
        try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
      }
      onChange();
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-on"); }, 1900);
  }

  /* ---------------- tabs ---------------- */
  var tabs = $$(".tab");
  var panels = $$(".panel");

  function activate(id, updateHash) {
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-target") === id;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      var on = p.id === id;
      p.classList.toggle("is-active", on);
      if (on) { p.removeAttribute("hidden"); }
      else { p.setAttribute("hidden", ""); }
    });
    if (updateHash !== false && location.hash !== "#" + id) {
      try { history.replaceState(null, "", "#" + id); } catch (e) { location.hash = id; }
    }
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function () { activate(t.getAttribute("data-target")); });
    t.addEventListener("keydown", function (e) {
      var i = tabs.indexOf(t);
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) {
        e.preventDefault();
        next.focus();
        activate(next.getAttribute("data-target"));
      }
    });
  });

  var initial = (location.hash || "").replace("#", "");
  if (["calc-1", "calc-2", "calc-3"].indexOf(initial) !== -1) activate(initial, false);

  /* ============================================================
     ① 국가장학금 (2027 · 5구간)
     ============================================================ */
  var MEDIAN_2027 = {
    1: 2736042, 2: 4480645, 3: 5718091, 4: 6929885, 5: 8063019, 6: 9129201
  };
  var CUT = { "가": 0.7, "나": 1.3, "다": 2.0, "라": 3.0 };
  var ORDER = ["가", "나", "다", "라", "마"];
  var LEGACY = { "가": "1~3구간", "나": "4~6구간", "다": "7~8구간", "라": "9구간", "마": "10구간" };

  // [학기, 연간]
  var TYPE1 = {
    "가": [3000000, 6000000],
    "나": [2200000, 4400000],
    "다": [1800000, 3600000],
    "라": [500000, 1000000],
    "마": [0, 0]
  };
  var MULTI_FIRST = {
    "가": [3050000, 6100000],
    "나": [2525000, 5050000],
    "다": [2325000, 4650000],
    "라": [675000, 1350000],
    "마": [0, 0]
  };
  var MULTI_THIRD = {
    "가": [-1, -1], "나": [-1, -1], "다": [-1, -1], // -1 = 등록금 전액
    "라": [1000000, 2000000],
    "마": [0, 0]
  };

  var sEls = {
    household: $("#s-household"),
    income: $("#s-income"),
    children: $("#s-children"),
    basic: $("#s-basic"),
    tuition: $("#s-tuition"),
    grade: $("#s-grade"),
    sem: $("#s-sem"),
    year: $("#s-year"),
    median: $("#s-median"),
    cut: $("#s-cut"),
    incomeOut: $("#s-income-out"),
    rate: $("#s-rate"),
    tuitionRow: $("#s-tuition-row"),
    burden: $("#s-burden"),
    note: $("#s-note")
  };

  var sState = { grade: "나", sem: 2200000, year: 4400000, label: "Ⅰ유형", text: "" };

  function gradeOf(income, median) {
    if (income <= median * CUT["가"]) return "가";
    if (income <= median * CUT["나"]) return "나";
    if (income <= median * CUT["다"]) return "다";
    if (income <= median * CUT["라"]) return "라";
    return "마";
  }

  function renderScholarship() {
    var hh = parseInt(sEls.household.value, 10) || 4;
    var median = MEDIAN_2027[hh];
    var income = numFromInput(sEls.income);
    var tuition = numFromInput(sEls.tuition);
    var basic = sEls.basic.checked;
    var children = sEls.children.value;

    var grade = gradeOf(income, median);
    var sem = 0, year = 0, label = "Ⅰ유형", note = "";
    var isFull = false;

    if (income <= 0) {
      sState = { grade: "—", sem: 0, year: 0, label: "", income: 0, hh: hh, tuition: tuition, basic: basic, isFull: false };
      sEls.grade.textContent = "—";
      sEls.grade.style.fontSize = "26px";
      sEls.sem.innerHTML = "—";
      sEls.year.textContent = "월 소득인정액을 입력해 주세요";
      sEls.median.textContent = won(median);
      sEls.cut.textContent = "—";
      sEls.incomeOut.textContent = "0원";
      sEls.rate.textContent = "—";
      sEls.tuitionRow.setAttribute("hidden", "");
      sEls.note.textContent = "소득인정액을 모르면 한국장학재단 ‘소득인정액 모의계산’에서 먼저 확인해 보세요.";
      sEls.note.classList.remove("is-warn");
      return;
    }

    // 다자녀 vs Ⅰ유형: 유리한 쪽 (중복 수혜 불가)
    var multi = null;
    if (children === "first") multi = MULTI_FIRST[grade];
    if (children === "third") multi = MULTI_THIRD[grade];

    if (basic) {
      isFull = true;
      label = "기초·차상위";
      note = "기초생활수급자·차상위계층은 구간과 별개로 등록금 전액 지원 대상입니다.";
    } else if (multi && (multi[0] === -1 || multi[1] > TYPE1[grade][1])) {
      sem = multi[0] === -1 ? -1 : multi[0];
      year = multi[1] === -1 ? -1 : multi[1];
      label = children === "third" ? "다자녀(셋째 이상)" : "다자녀(첫째·둘째)";
      isFull = multi[0] === -1;
      note = "다자녀 국가장학금이 Ⅰ유형보다 유리해 다자녀 기준을 적용했습니다(중복 수혜 불가).";
    } else {
      sem = TYPE1[grade][0];
      year = TYPE1[grade][1];
      label = "Ⅰ유형";
    }

    // 등록금 상한
    if (tuition > 0) {
      if (isFull) { sem = tuition; year = tuition * 2; }
      else { sem = Math.min(sem, tuition); year = sem * 2; }
    }

    sState = { grade: grade, sem: sem, year: year, label: label, income: income, hh: hh, tuition: tuition, basic: basic, isFull: isFull };

    sEls.grade.textContent = basic ? "전액" : grade;
    sEls.grade.style.fontSize = basic ? "15px" : "";

    if (isFull && tuition === 0) {
      sEls.sem.innerHTML = "등록금 전액";
      sEls.year.textContent = "등록금 범위 안에서 전액 지원";
    } else if (isFull) {
      sEls.sem.innerHTML = won(sem).replace("원", "") + "<span>원</span>";
      sEls.year.textContent = "1년 " + won(year) + " (등록금 전액)";
    } else if (sem === 0) {
      sEls.sem.innerHTML = "지원 없음";
      sEls.year.textContent = "마 구간은 Ⅰ유형 지원 대상이 아닙니다";
    } else {
      sEls.sem.innerHTML = sem.toLocaleString("ko-KR") + "<span>원</span>";
      sEls.year.textContent = "1년 최대 " + won(year);
    }

    sEls.median.textContent = won(median);
    if (grade === "마") {
      sEls.cut.textContent = won(Math.round(median * 3.0)) + " 초과";
    } else {
      sEls.cut.textContent = won(Math.round(median * CUT[grade])) + " 이하";
    }
    sEls.incomeOut.textContent = won(income);

    if (isFull) {
      sEls.rate.textContent = "등록금 전액";
    } else if (sem === 0) {
      sEls.rate.textContent = "미지원";
    } else if (tuition > 0) {
      sEls.rate.textContent = label + " · 등록금 범위 내";
    } else {
      var baseSem = label === "Ⅰ유형" ? TYPE1[grade][0] : (children === "third" ? MULTI_THIRD[grade][0] : MULTI_FIRST[grade][0]);
      var baseYear = label === "Ⅰ유형" ? TYPE1[grade][1] : (children === "third" ? MULTI_THIRD[grade][1] : MULTI_FIRST[grade][1]);
      sEls.rate.textContent = label + " · 학기 " + manwon(baseSem) + " / 연 " + manwon(baseYear);
    }

    if (tuition > 0 && !(isFull && sem === tuition)) {
      sEls.tuitionRow.removeAttribute("hidden");
      sEls.burden.textContent = won(Math.max(0, tuition - sem));
    } else if (tuition > 0) {
      sEls.tuitionRow.removeAttribute("hidden");
      sEls.burden.textContent = "0원 (전액 지원)";
    } else {
      sEls.tuitionRow.setAttribute("hidden", "");
    }

    if (!note) {
      if (grade === "마") note = "마 구간(기존 10구간)은 Ⅰ유형 지원 대상이 아닙니다. Ⅱ유형(대학 자체)과 교내장학금을 확인해 보세요.";
      else if (children === "none") note = "3자녀 이상 가구라면 다자녀 국가장학금으로 더 받을 수 있습니다.";
      else note = "구간이 바뀌어도 받는 금액은 그대로입니다. 소득·재산 변동만 반영됩니다.";
    }
    sEls.note.textContent = note;
    sEls.note.classList.toggle("is-warn", grade === "마" && !basic);
  }

  bindMoneyInput(sEls.income, renderScholarship);
  bindMoneyInput(sEls.tuition, renderScholarship);
  sEls.household.addEventListener("change", renderScholarship);
  sEls.children.addEventListener("change", renderScholarship);
  sEls.basic.addEventListener("change", renderScholarship);
  $$("[data-income]").forEach(function (b) {
    b.addEventListener("click", function () {
      sEls.income.value = parseInt(b.getAttribute("data-income"), 10).toLocaleString("ko-KR");
      renderScholarship();
    });
  });

  function scholarshipText() {
    var s = sState;
    var head = "2027 국가장학금 모의계산";
    var line1 = s.basic
      ? s.hh + "인 가구 · 기초·차상위 → 등록금 전액 지원 대상"
      : s.hh + "인 가구 · 월 소득인정액 " + won(s.income) + " → " + s.grade + "구간(" + LEGACY[s.grade] + ")";
    var line2;
    if (s.isFull && !s.tuition) line2 = "예상 지원: 등록금 전액";
    else if (s.sem === 0) line2 = "예상 지원: Ⅰ유형 미지원";
    else line2 = "예상 지원: 1학기 " + won(s.sem) + " / 1년 " + won(s.year) + (s.label !== "Ⅰ유형" ? " (" + s.label + ")" : "");
    return head + "\n" + line1 + "\n" + line2 + "\n캠퍼스 계산기 https://appl3juic2.github.io/campus-life-calc/#calc-1";
  }

  /* ============================================================
     ② 원룸 실월세
     ============================================================ */
  var rEls = {
    deposit: $("#r-deposit"),
    rent: $("#r-rent"),
    maint: $("#r-maint"),
    etc: $("#r-etc"),
    elec: $("#r-elec"),
    gas: $("#r-gas"),
    water: $("#r-water"),
    net: $("#r-net"),
    youth: $("#r-youth"),
    loan: $("#r-loan"),
    loanFields: $("#r-loan-fields"),
    loanAmt: $("#r-loan-amt"),
    loanRate: $("#r-loan-rate"),
    month: $("#r-month"),
    year: $("#r-year"),
    rentOut: $("#r-rent-out"),
    maintOut: $("#r-maint-out"),
    utilOut: $("#r-util-out"),
    netOut: $("#r-net-out"),
    loanRow: $("#r-loan-row"),
    loanOut: $("#r-loan-out"),
    youthRow: $("#r-youth-row"),
    youthOut: $("#r-youth-out"),
    first: $("#r-first"),
    year2: $("#r-year2"),
    tag: $("#r-tag"),
    note: $("#r-note")
  };

  var rState = {};

  function renderRent() {
    var deposit = numFromInput(rEls.deposit);
    var rent = numFromInput(rEls.rent);
    var maint = numFromInput(rEls.maint);
    var etc = numFromInput(rEls.etc);
    var elec = numFromInput(rEls.elec);
    var gas = numFromInput(rEls.gas);
    var water = numFromInput(rEls.water);
    var net = numFromInput(rEls.net);
    var youth = rEls.youth.checked ? Math.min(rent, 200000) : 0;
    var loanOn = rEls.loan.checked;
    var loanAmt = numFromInput(rEls.loanAmt);
    var rate = parseFloat(String(rEls.loanRate.value).replace(/[^\d.]/g, "")) || 0;
    var interest = loanOn ? Math.round(loanAmt * (rate / 100) / 12) : 0;

    var util = elec + gas + water;
    var netEtc = net + etc;
    var month = rent + maint + util + netEtc + interest - youth;
    var year = month * 12;
    var first = deposit + rent + maint;

    rState = {
      rent: rent, maint: maint, util: util, netEtc: netEtc, interest: interest,
      youth: youth, month: month, year: year, deposit: deposit, first: first,
      loanOn: loanOn, loanAmt: loanAmt, rate: rate
    };

    rEls.month.innerHTML = month.toLocaleString("ko-KR") + "<span>원</span>";
    rEls.year.textContent = "1년 " + won(year);
    rEls.rentOut.textContent = won(rent);
    rEls.maintOut.textContent = won(maint);
    rEls.utilOut.textContent = won(util);
    rEls.netOut.textContent = won(netEtc);
    rEls.loanRow.hidden = !loanOn;
    rEls.loanOut.textContent = won(interest) + (loanOn ? " (" + loanAmt.toLocaleString("ko-KR") + "원 × " + rate + "%)" : "");
    rEls.youthRow.hidden = !rEls.youth.checked;
    rEls.youthOut.textContent = "−" + won(youth);
    rEls.first.textContent = won(first);
    rEls.year2.textContent = won(year);

    rEls.loanFields.hidden = !loanOn;

    var base = rent + maint + util + netEtc + interest;
    var extraPct = rent > 0 ? Math.round(((base - rent) / rent) * 100) : 0;
    var note;
    if (rent <= 0) {
      note = "월세를 입력하면 실제 주거비가 계산됩니다.";
    } else {
      note = "월세 " + won(rent) + "만 보면 " + won(rent) + "이지만, 관리비·공과금까지 더하면 " + won(base) + "입니다. 월세 대비 " + (extraPct >= 0 ? "+" : "") + extraPct + "%.";
    }
    if (rEls.youth.checked) {
      note += " 여기에 청년월세 " + won(youth) + "을 빼면 실제 부담은 " + won(month) + "입니다. 지원은 2026년 신청이 5월 29일 마감됐고 다음 모집은 2027년입니다(월 최대 20만 원·최대 24개월).";
    }
    rEls.note.textContent = note;

    rEls.tag.textContent = rEls.youth.checked ? "청년월세 반영" : "공과금 포함";
  }

  [rEls.deposit, rEls.rent, rEls.maint, rEls.etc, rEls.elec, rEls.gas, rEls.water, rEls.net, rEls.loanAmt].forEach(function (el) {
    bindMoneyInput(el, renderRent);
  });
  rEls.loanRate.addEventListener("input", function () {
    rEls.loanRate.value = rEls.loanRate.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
    renderRent();
  });
  rEls.youth.addEventListener("change", renderRent);
  rEls.loan.addEventListener("change", renderRent);

  function rentText() {
    var s = rState;
    var parts = [];
    parts.push("원룸 실제 주거비 계산");
    parts.push("월세 " + won(s.rent) + " + 관리비 " + won(s.maint) + " + 공과금 " + won(s.util) + " + 인터넷·기타 " + won(s.netEtc));
    if (s.loanOn) parts.push("보증금 대출 이자 " + won(s.interest) + " 포함");
    if (s.youth > 0) parts.push("청년월세 지원 −" + won(s.youth));
    parts.push("→ 한 달 " + won(s.month) + " / 1년 " + won(s.year));
    parts.push("입주 첫 달 필요 현금 " + won(s.first));
    parts.push("캠퍼스 계산기 https://appl3juic2.github.io/campus-life-calc/#calc-2");
    return parts.join("\n");
  }

  /* ============================================================
     ③ 알바 주휴수당
     ============================================================ */
  var aEls = {
    wage: $("#a-wage"),
    hours: $("#a-hours"),
    range: $("#a-hours-range"),
    meal: $("#a-meal"),
    net: $("#a-net"),
    gross: $("#a-gross"),
    weeklyHoliday: $("#a-weekly-holiday"),
    weekly: $("#a-weekly"),
    monthGross: $("#a-month-gross"),
    deduct: $("#a-deduct"),
    breakdown: $("#a-breakdown"),
    year: $("#a-year"),
    effective: $("#a-effective"),
    tag: $("#a-tag"),
    note: $("#a-note")
  };

  var TAX_MODE = "insurance";
  var WEEKS_PER_MONTH = 365 / 7 / 12; // 4.3452…

  $$("[data-tax]").forEach(function (b) {
    b.addEventListener("click", function () {
      TAX_MODE = b.getAttribute("data-tax");
      $$("[data-tax]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
      renderWage();
    });
  });

  function calcIncomeTax(annualGross, annualPension) {
    if (annualGross <= 0) return 0;
    var ded;
    if (annualGross <= 5000000) ded = annualGross * 0.7;
    else if (annualGross <= 15000000) ded = 3500000 + (annualGross - 5000000) * 0.4;
    else if (annualGross <= 45000000) ded = 7500000 + (annualGross - 15000000) * 0.15;
    else if (annualGross <= 100000000) ded = 12000000 + (annualGross - 45000000) * 0.05;
    else ded = 14750000 + (annualGross - 100000000) * 0.02;

    var workIncome = Math.max(0, annualGross - ded);
    var taxBase = Math.max(0, workIncome - 1500000 - annualPension);

    var tax;
    if (taxBase <= 14000000) tax = taxBase * 0.06;
    else if (taxBase <= 50000000) tax = taxBase * 0.15 - 1260000;
    else if (taxBase <= 88000000) tax = taxBase * 0.24 - 5760000;
    else if (taxBase <= 150000000) tax = taxBase * 0.35 - 15440000;
    else if (taxBase <= 300000000) tax = taxBase * 0.38 - 19940000;
    else if (taxBase <= 500000000) tax = taxBase * 0.40 - 25940000;
    else if (taxBase <= 1000000000) tax = taxBase * 0.42 - 35940000;
    else tax = taxBase * 0.45 - 65940000;

    var credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var cap = annualGross <= 33000000 ? 740000 : annualGross <= 70000000 ? 660000 : 500000;
    credit = Math.min(credit, cap);
    return Math.max(0, tax - credit);
  }

  function renderWage() {
    var wage = numFromInput(aEls.wage);
    var hoursRaw = numFromInput(aEls.hours);
    var hours = clamp(hoursRaw || 0, 0, 60);
    var meal = aEls.meal.checked ? 200000 : 0;

    var holidayHours = hours >= 15 ? Math.min(hours, 40) / 40 * 8 : 0;
    var holiday = Math.round(holidayHours * wage);
    var weekly = Math.round(hours * wage + holiday);
    var monthGross = Math.round(weekly * WEEKS_PER_MONTH);
    var taxable = Math.max(0, monthGross - meal);

    var rows = [];
    var deduct = 0, incomeTax = 0, pension = 0, health = 0, ltc = 0, emp = 0, local = 0, freelanceTax = 0;

    if (TAX_MODE === "insurance" && taxable > 0) {
      pension = Math.floor(taxable * 0.0475);
      health = Math.floor(taxable * 0.03595);
      ltc = Math.floor(health * 0.1314);
      emp = Math.floor(taxable * 0.009);
      var annualTax = calcIncomeTax(taxable * 12, pension * 12);
      incomeTax = Math.floor(annualTax / 12 / 10) * 10;
      if (incomeTax < 1000) incomeTax = 0; // 소액부징수
      local = Math.floor(incomeTax * 0.1 / 10) * 10;
      deduct = pension + health + ltc + emp + incomeTax + local;

      rows.push(["국민연금 (4.75%)", "−" + won(pension)]);
      rows.push(["건강보험 (3.595%)", "−" + won(health)]);
      rows.push(["장기요양 (건보의 13.14%)", "−" + won(ltc)]);
      rows.push(["고용보험 (0.9%)", "−" + won(emp)]);
      rows.push(["소득세 (간이 추정)", "−" + won(incomeTax)]);
      rows.push(["지방소득세 (10%)", "−" + won(local)]);
      if (meal > 0) rows.push(["비과세 식대", "+" + won(meal)]);
    } else if (TAX_MODE === "freelance" && monthGross > 0) {
      freelanceTax = Math.round(monthGross * 0.033 / 10) * 10;
      deduct = freelanceTax;
      rows.push(["사업소득세 (3%)", "−" + won(Math.round(monthGross * 0.03 / 10) * 10)]);
      rows.push(["지방소득세 (0.3%)", "−" + won(Math.round(monthGross * 0.003 / 10) * 10)]);
    } else {
      rows.push(["공제 없음", "0원"]);
    }

    var net = monthGross - deduct;
    var monthHours = (hours + holidayHours) * WEEKS_PER_MONTH;
    var effective = monthHours > 0 ? net / monthHours : 0;

    aEls.net.innerHTML = net.toLocaleString("ko-KR") + "<span>원</span>";
    aEls.gross.textContent = "세전 " + won(monthGross) + " · 월 " + (Math.round(monthHours * 10) / 10) + "시간";
    aEls.weeklyHoliday.textContent = holiday > 0 ? won(holiday) : "없음 (주 15시간 미만)";
    aEls.weekly.textContent = won(weekly);
    aEls.monthGross.textContent = won(monthGross);
    aEls.deduct.textContent = "−" + won(deduct);
    aEls.year.textContent = won(net * 12);
    aEls.effective.textContent = won(effective);
    aEls.tag.textContent = TAX_MODE === "insurance" ? "4대보험 공제" : TAX_MODE === "freelance" ? "3.3% 공제" : "공제 없음";

    aEls.breakdown.innerHTML = rows.map(function (r) {
      return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>";
    }).join("");

    // notes
    var notes = [];
    if (hours < 15) notes.push("주 " + (hoursRaw || 0) + "시간은 4주 평균 15시간 미만이라 주휴수당이 없습니다. 4대보험도 가입 대상이 아닐 수 있습니다.");
    if (wage > 0 && wage < 10320) notes.push("2026년 최저시급 10,320원보다 낮습니다 — 최저임금법 위반 소지가 있습니다.");
    if (wage >= 10700 && wage > 10320) notes.push("2027년 최저시급은 10,700원입니다. 2027년 근무분부터 이 금액 이상이어야 합니다.");
    if (hours > 40) notes.push("주 40시간 초과분의 연장근로수당(50% 가산)은 포함하지 않았습니다.");
    if (TAX_MODE === "insurance" && hours > 0 && hours < 15) notes.push("4대보험료는 근로자 부담분 요율로 계산한 추정치입니다.");
    if (!notes.length) notes.push("주휴수당은 1주 소정근로일을 개근해야 발생합니다. 지각·조퇴는 결근이 아닙니다.");
    aEls.note.textContent = notes.join(" ");
    aEls.note.classList.toggle("is-warn", wage > 0 && wage < 10320);

    aState = {
      wage: wage, hours: hours, holiday: holiday, weekly: weekly, monthGross: monthGross,
      deduct: deduct, net: net, mode: TAX_MODE
    };
  }

  var aState = {};

  bindMoneyInput(aEls.wage, renderWage);
  aEls.hours.addEventListener("input", function () {
    var v = digits(aEls.hours.value);
    aEls.hours.value = v;
    if (v !== "") aEls.range.value = clamp(parseInt(v, 10), 1, 52);
    renderWage();
  });
  aEls.range.addEventListener("input", function () {
    aEls.hours.value = aEls.range.value;
    renderWage();
  });
  aEls.meal.addEventListener("change", renderWage);
  $$("[data-wage]").forEach(function (b) {
    b.addEventListener("click", function () {
      aEls.wage.value = parseInt(b.getAttribute("data-wage"), 10).toLocaleString("ko-KR");
      renderWage();
    });
  });

  function wageText() {
    var s = aState;
    var modeLabel = s.mode === "insurance" ? "4대보험" : s.mode === "freelance" ? "3.3%" : "공제 없음";
    return [
      "알바 주휴수당·실수령액 계산",
      "시급 " + won(s.wage) + " · 주 " + s.hours + "시간 · " + modeLabel,
      "주휴수당 " + won(s.holiday) + " · 주급 " + won(s.weekly),
      "월 세전 " + won(s.monthGross) + " − 공제 " + won(s.deduct),
      "→ 월 실수령 " + won(s.net) + " (연 " + won(s.net * 12) + ")",
      "캠퍼스 계산기 https://appl3juic2.github.io/campus-life-calc/#calc-3"
    ].join("\n");
  }

  /* ============================================================
     copy / share
     ============================================================ */
  function textFor(id) {
    if (id === "calc-1") return scholarshipText();
    if (id === "calc-2") return rentText();
    if (id === "calc-3") return wageText();
    return "";
  }

  function copyText(text, doneMsg) {
    var ok = function () { toast(doneMsg || "결과를 복사했어요"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, function () { fallbackCopy(text, ok); });
    } else {
      fallbackCopy(text, ok);
    }
  }
  function fallbackCopy(text, ok) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); ok(); } catch (e) { toast("복사에 실패했어요"); }
    document.body.removeChild(ta);
  }

  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () { copyText(textFor(b.getAttribute("data-copy")), "결과를 복사했어요"); });
  });
  $$("[data-share]").forEach(function (b) {
    b.addEventListener("click", function () {
      var id = b.getAttribute("data-share");
      var text = textFor(id);
      if (navigator.share) {
        navigator.share({ title: "캠퍼스 계산기", text: text }).catch(function () { /* user cancelled */ });
      } else {
        copyText(text, "공유 문구를 복사했어요 — 붙여넣기 하세요");
      }
    });
  });

  /* ---------------- boot ---------------- */
  renderScholarship();
  renderRent();
  renderWage();
})();
