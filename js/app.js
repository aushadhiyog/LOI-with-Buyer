(() => {
  'use strict';

  const form = document.getElementById('buyerForm');
  if (!form) return;
  const TOTAL_STEPS = 5;
  const DRAFT_KEY = 'aushadhiyog_buyer_interest_draft_v1';
  const LANG_KEY = 'aushadhiyog_buyer_language';
  const SUPABASE_URL = 'https://wopegverenacfsrxyvoe.supabase.co';
  const SUPABASE_PUBLIC_KEY = 'sb_publishable_NJqbTz6P9UVhhIAE4k0fRw_zAmkxJ8b';
  const SUPABASE_ANON_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndvcGVndmVyZW5hY2Zzcnh5dm9lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NDk4OTIsImV4cCI6MjExMzMyNTg5Mn0.XFd-5BJr4LmRX_ebAP1ie7c__Hhft114MTzKf_wRWq8';
  const SUBMIT_ENDPOINT = `${SUPABASE_URL}/functions/v1/buyer-submit`;
  let pendingRequestKey = (() => { try { return sessionStorage.getItem('aushadhiyog_pending_buyer_request') || null; } catch (_) { return null; } })();
  let allocatedRecordNumber = (() => { try { return sessionStorage.getItem('aushadhiyog_registered_buyer_number') || null; } catch (_) { return null; } })();
  let previewUrl = null;
  let previewPdfDocument = null;
  let previewPageNumber = 1;
  let previewRenderTask = null;
  const storageGet = (key) => { try { return localStorage.getItem(key); } catch (error) { return null; } };
  const storageSet = (key, value) => { try { localStorage.setItem(key, value); } catch (error) { /* Storage is optional. */ } };
  const VALUE_TEXT = {
    channel: {
      'in-person': ['व्यक्तिगत', 'In person'], phone: ['फोन', 'Phone'], online: ['ऑनलाइन', 'Online'], email: ['ईमेल', 'Email']
    },
    category: {
      pharma: ['फार्मा', 'Pharma'], ayurvedic: ['आयुर्वेदिक', 'Ayurvedic'], herbal: ['हर्बल', 'Herbal'], nutraceutical: ['न्यूट्रास्यूटिकल', 'Nutraceutical'], other: ['अन्य', 'Other']
    },
    form: {
      raw: ['कच्चा', 'Raw'], dried: ['सूखा', 'Dried'], graded: ['ग्रेडेड', 'Graded'], powder: ['पाउडर', 'Powder'], oil: ['तेल', 'Oil'], extract: ['एक्सट्रैक्ट', 'Extract'], other: ['अन्य', 'Other']
    },
    frequency: {
      'one-time': ['एक बार', 'One-time'], monthly: ['मासिक', 'Monthly'], quarterly: ['तिमाही', 'Quarterly'], seasonal: ['मौसमी', 'Seasonal'], regular: ['नियमित', 'Regular'], other: ['अन्य', 'Other']
    },
    response: {
      profile: ['प्रोफाइल में रुचि', 'Interested in profile'], sample: ['नमूना / COA रिपोर्ट मांगी', 'Sample / COA report requested'], price: ['मूल्य एवं शर्तों पर चर्चा', 'Discussed price & terms'], regular: ['नियमित खरीद की संभावना', 'Potential for regular purchase']
    },
    status: {
      initial: ['प्रारंभिक संपर्क', 'Initial contact'], positive: ['सकारात्मक', 'Positive'], testing: ['नमूना परीक्षण जारी', 'Sample testing ongoing'], discussion: ['बातचीत जारी', 'Discussion ongoing'], po: ['PO प्राप्त', 'PO received'], 'no-interest': ['फिलहाल रुचि नहीं', 'No current interest']
    },
    nextAction: {
      profile: ['प्रोफाइल / सूची भेजें', 'Send profile / catalogue'], sample: ['नमूना / कोटेशन भेजें', 'Send sample / quotation'], report: ['टेस्ट रिपोर्ट साझा करें', 'Share test report'], meeting: ['अगली बैठक तय करें', 'Schedule next meeting']
    }
  };
  const TEXT = {
    hi: {
      channel: 'कम से कम एक संपर्क माध्यम चुनें।', category: 'कम से कम एक व्यावसायिक श्रेणी चुनें।', response: 'कम से कम एक प्रतिक्रिया चुनें।', followup: 'अगला कदम, अगली संपर्क तिथि और जिम्मेदार प्रतिनिधि भरें।', product: 'कम से कम एक उत्पाद का नाम भरें।', productComplete: 'हर शुरू की गई उत्पाद पंक्ति में नाम, स्वरूप, मात्रा और खरीद आवृत्ति भरें।', status: 'वर्तमान स्थिति चुनें।', signature: 'दोनों पक्षों के नाम और हस्ताक्षर की पुष्टि भरें।', required: 'कृपया इस चरण के आवश्यक फील्ड पूरे करें।', invalid: 'कृपया सही फॉर्मेट में जानकारी भरें।', saved: 'रिकॉर्ड आपके डिवाइस पर डाउनलोड हो गया।', maxProducts: 'अधिकतम 6 उत्पाद जोड़े जा सकते हैं।', oneProduct: 'कम से कम एक उत्पाद पंक्ति आवश्यक है।', generic: 'रिकॉर्ड तैयार है। इसे डाउनलोड या प्रिंट करें।'
    },
    en: {
      channel: 'Select at least one contact channel.', category: 'Select at least one business category.', response: 'Select at least one response.', followup: 'Enter a next action, next contact date and responsible representative.', product: 'Enter at least one product name.', productComplete: 'For each started product row, enter the name, form, quantity and purchase frequency.', status: 'Select the current status.', signature: 'Enter the names and typed acknowledgement for both representatives.', required: 'Please complete the required fields in this section.', invalid: 'Please enter the information in a valid format.', saved: 'The record has been downloaded to your device.', maxProducts: 'You can add up to 6 products.', oneProduct: 'At least one product row is required.', generic: 'Your record is ready to download or print.'
    }
  };

  let language = storageGet(LANG_KEY) || 'en';
  if (language !== 'hi' && language !== 'en') language = 'en';
  let currentStep = 1;
  const reviewedSteps = new Set();
  const interactedSteps = new Set();
  let toastTimer;

  const dateToday = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };
  const formatRecordDate = (isoDate) => {
    const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
  };
  const parseRecordDate = (value) => {
    const match = String(value || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return '';
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    if (year < 1000) return '';
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return '';
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };
  function applyLanguage(nextLanguage) {
    language = nextLanguage === 'hi' ? 'hi' : 'en';
    document.documentElement.lang = language;
    document.title = language === 'hi' ? 'खरीदार रुचि एवं संपर्क | Aushadhiyog' : 'Buyer Interest & Engagement | Aushadhiyog';
    document.body.classList.toggle('lang-hi', language === 'hi');
    storageSet(LANG_KEY, language);
    document.querySelectorAll('[data-hi-placeholder]').forEach((node) => {
      if (!node.hasAttribute('data-en-placeholder')) node.setAttribute('data-en-placeholder', node.getAttribute('placeholder') || '');
    });
    document.querySelectorAll('[data-hi][data-en]').forEach((node) => {
      const translated = node.getAttribute(`data-${language}`);
      const textNodes = [...node.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE);
      const textNode = textNodes.find((child) => child.textContent.trim());
      if (textNode && node.children.length) {
        textNode.textContent = `${translated} `;
        textNodes.filter((child) => child !== textNode).forEach((child) => { child.textContent = ''; });
      } else if (textNode) {
        textNode.textContent = translated;
        textNodes.filter((child) => child !== textNode).forEach((child) => { child.textContent = ''; });
      } else {
        node.textContent = translated;
      }
    });
    document.querySelectorAll('[data-hi-placeholder],[data-en-placeholder]').forEach((node) => {
      const placeholder = node.getAttribute(`data-${language}-placeholder`);
      if (placeholder !== null) node.placeholder = placeholder;
    });
    document.querySelectorAll('[data-hi-aria-label],[data-en-aria-label]').forEach((node) => {
      const label = node.getAttribute(`data-${language}-aria-label`);
      if (label) node.setAttribute('aria-label', label);
    });
    document.querySelectorAll('.language-btn').forEach((button) => {
      const active = button.dataset.lang === language;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.querySelector('.step-nav').setAttribute('aria-label', language === 'hi' ? 'फॉर्म के चरण' : 'Form sections');
    updateStepUI();
    updateProductRows();
  }

  function showToast(message, error = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.toggle('error', error);
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
  }

  function addProductRow(values = {}) {
    const tbody = document.getElementById('productRows');
    const count = tbody.children.length;
    if (count >= 6) {
      showToast(TEXT[language].maxProducts, true);
      return;
    }
    const row = document.createElement('tr');
    row.className = 'product-row';
    row.innerHTML = `
      <td class="product-index">${count + 1}</td>
      <td><input name="productName" maxlength="120" aria-label="${language === 'hi' ? 'उत्पाद का नाम' : 'Product name'}" placeholder="${language === 'hi' ? 'उदा. अश्वगंधा' : 'e.g. Ashwagandha'}"></td>
      <td><select name="productForm" aria-label="${language === 'hi' ? 'उत्पाद का स्वरूप' : 'Product form'}"><option value="" data-hi="स्वरूप चुनें" data-en="Select form">${language === 'hi' ? 'स्वरूप चुनें' : 'Select form'}</option>${optionMarkup('form')}</select></td>
      <td><input name="productQuantity" maxlength="80" aria-label="${language === 'hi' ? 'संभावित मात्रा' : 'Estimated quantity'}" placeholder="${language === 'hi' ? 'उदा. 500 kg' : 'e.g. 500 kg'}"></td>
      <td><select name="productFrequency" aria-label="${language === 'hi' ? 'खरीद आवृत्ति' : 'Purchase frequency'}"><option value="" data-hi="आवृत्ति चुनें" data-en="Select frequency">${language === 'hi' ? 'आवृत्ति चुनें' : 'Select frequency'}</option>${optionMarkup('frequency')}</select></td>
      <td><button type="button" class="remove-product" aria-label="${language === 'hi' ? 'उत्पाद हटाएं' : 'Remove product'}" title="${language === 'hi' ? 'हटाएं' : 'Remove'}">×</button></td>`;
    tbody.appendChild(row);
    row.querySelector('[name="productName"]').value = values.name || '';
    row.querySelector('[name="productForm"]').value = values.form || '';
    row.querySelector('[name="productQuantity"]').value = values.quantity || '';
    row.querySelector('[name="productFrequency"]').value = values.frequency || '';
    row.querySelector('.remove-product').addEventListener('click', () => {
      interactedSteps.add(2);
      if (tbody.children.length <= 1) {
        showToast(TEXT[language].oneProduct, true);
        return;
      }
      row.remove();
      updateProductRows();
      updateStepUI();
      persistDraft();
    });
    updateProductRows();
  }

  function optionMarkup(group) {
    return Object.entries(VALUE_TEXT[group]).map(([value, labels]) => `<option value="${escapeHTML(value)}" data-hi="${escapeHTML(labels[0])}" data-en="${escapeHTML(labels[1])}">${escapeHTML(labels[language === 'hi' ? 0 : 1])}</option>`).join('');
  }

  function updateProductRows() {
    const rows = [...document.querySelectorAll('.product-row')];
    rows.forEach((row, index) => {
      row.querySelector('.product-index').textContent = String(index + 1);
      const productName = row.querySelector('[name="productName"]');
      const productForm = row.querySelector('[name="productForm"]');
      const productQuantity = row.querySelector('[name="productQuantity"]');
      const productFrequency = row.querySelector('[name="productFrequency"]');
      productName.setAttribute('aria-label', language === 'hi' ? `उत्पाद ${index + 1} का नाम` : `Product ${index + 1} name`);
      productName.placeholder = language === 'hi' ? 'उदा. अश्वगंधा' : 'e.g. Ashwagandha';
      productForm.setAttribute('aria-label', language === 'hi' ? `उत्पाद ${index + 1} का स्वरूप` : `Product ${index + 1} form`);
      productQuantity.setAttribute('aria-label', language === 'hi' ? `उत्पाद ${index + 1} की संभावित मात्रा` : `Product ${index + 1} estimated quantity`);
      productQuantity.placeholder = language === 'hi' ? 'उदा. 500 kg' : 'e.g. 500 kg';
      productFrequency.setAttribute('aria-label', language === 'hi' ? `उत्पाद ${index + 1} की खरीद आवृत्ति` : `Product ${index + 1} purchase frequency`);
      row.querySelector('.remove-product').setAttribute('aria-label', language === 'hi' ? `उत्पाद ${index + 1} हटाएं` : `Remove product ${index + 1}`);
      row.querySelector('.remove-product').title = language === 'hi' ? 'हटाएं' : 'Remove';
    });
    const add = document.getElementById('addProduct');
    if (add) add.disabled = rows.length >= 6;
  }

  function getStepIssues(step) {
    const section = document.querySelector(`.form-step[data-step="${step}"]`);
    if (!section) return [];
    const issues = [];
    const add = (field) => { if (field && !issues.includes(field)) issues.push(field); };
    const field = (name) => section.querySelector(`[name="${name}"]`);
    const checked = (name) => section.querySelector(`[name="${name}"]:checked`);

    for (const control of section.querySelectorAll('input,select,textarea')) {
      if (control.type === 'radio') {
        if (control.required && !checked(control.name)) add(control);
      } else if (control.type === 'checkbox') {
        if (control.required && !control.checked) add(control);
      } else if (control.required && !control.value.trim()) {
        add(control);
      } else if (control.value && !control.checkValidity()) {
        add(control);
      }
    }

    if (step === 1) {
      const recordDate = document.getElementById('recordDate');
      if (!parseRecordDate(recordDate.value) || !recordDate.checkValidity()) add(recordDate);
      const phone = field('phone');
      const digits = phone ? phone.value.replace(/\D/g, '').length : 0;
      if (!phone || digits < 10 || digits > 15 || !phone.checkValidity()) add(phone);
      if (!form.querySelector('[name="channel"]:checked')) add(form.querySelector('[name="channel"]'));
      if (!checked('category')) add(field('category'));
    }

    if (step === 2) {
      const rows = [...section.querySelectorAll('.product-row')];
      const started = rows.filter((row) => [...row.querySelectorAll('input,select')].some((control) => control.value.trim()));
      if (!started.length) add(rows[0]?.querySelector('[name="productName"]'));
      started.forEach((row) => {
        ['productName', 'productForm', 'productQuantity', 'productFrequency'].forEach((name) => {
          const control = row.querySelector(`[name="${name}"]`);
          if (!control.value.trim()) add(control);
        });
      });
    }
    if (step === 3) {
      if (!checked('response')) add(field('response'));
      if (!checked('status')) add(field('status'));
    }
    if (step === 4) {
      if (!checked('nextAction')) add(field('nextAction'));
      ['nextContactDate', 'responsibleRep'].forEach((name) => { if (!field(name).value.trim()) add(field(name)); });
    }
    if (step === 5 && !checked('acknowledged')) add(field('acknowledged'));
    return issues;
  }

  function syncFieldErrors() {
    form.querySelectorAll('[aria-invalid="true"]').forEach((control) => control.removeAttribute('aria-invalid'));
    form.querySelectorAll('.has-error').forEach((element) => element.classList.remove('has-error'));
    reviewedSteps.forEach((step) => {
      getStepIssues(step).forEach((control) => {
        control.setAttribute('aria-invalid', 'true');
        let container;
        if (control.name === 'recordDate') container = control.closest('.meta-field');
        else if (control.name === 'channel') container = document.querySelector('.channel-field');
        else if (control.name === 'response' || control.name === 'nextAction') container = control.closest('.form-step')?.querySelector('.choice-fieldset');
        else if (control.name === 'status') container = control.closest('.form-step')?.querySelector('.status-fieldset');
        else if (control.name === 'acknowledged') container = control.closest('.acknowledge');
        else if (['productName', 'productForm', 'productQuantity', 'productFrequency'].includes(control.name)) {
          container = control.closest('.product-row');
          const headerIndex = { productName: 2, productForm: 3, productQuantity: 4, productFrequency: 5 }[control.name];
          document.querySelector(`.product-table thead th:nth-child(${headerIndex})`)?.classList.add('has-error');
        }
        else container = control.closest('.field') || control.closest('.product-row');
        if (container) container.classList.add('has-error');
      });
    });
  }

  function updateStepUI() {
    document.querySelectorAll('.form-step').forEach((section) => {
      const active = Number(section.dataset.step) === currentStep;
      section.hidden = !active;
      section.classList.toggle('active', active);
    });
    document.querySelectorAll('.step-tab').forEach((tab) => {
      const number = Number(tab.dataset.stepTarget);
      const active = number === currentStep;
      const complete = isStepComplete(number);
      const reviewed = reviewedSteps.has(number);
      tab.classList.toggle('active', active);
      tab.classList.toggle('done', reviewed && complete);
      tab.classList.toggle('incomplete', reviewed && !complete);
      tab.disabled = false;
      if (reviewed) tab.setAttribute('aria-invalid', String(!complete)); else tab.removeAttribute('aria-invalid');
      if (active) tab.setAttribute('aria-current', 'step'); else tab.removeAttribute('aria-current');
    });
    syncFieldErrors();
    document.getElementById('progressBar').style.width = `${(currentStep / TOTAL_STEPS) * 100}%`;
    document.getElementById('stepCount').textContent = `${currentStep} / ${TOTAL_STEPS}`;
    document.getElementById('prevStep').hidden = currentStep === 1;
    document.getElementById('nextStep').hidden = currentStep === TOTAL_STEPS;
    document.getElementById('reviewBtn').hidden = currentStep !== TOTAL_STEPS;
  }

  function isStepComplete(step) {
    return getStepIssues(step).length === 0;
  }

  function validateStep(step) {
    const issues = getStepIssues(step);
    if (!issues.length) return true;
    const first = issues[0];
    const invalidFormat = first.value && first.type !== 'checkbox' && first.type !== 'radio' && !first.checkValidity();
    let message = invalidFormat ? TEXT[language].invalid : TEXT[language].required;
    if (!invalidFormat && step === 1 && first.name === 'channel') message = TEXT[language].channel;
    else if (!invalidFormat && step === 1 && first.name === 'category') message = TEXT[language].category;
    else if (!invalidFormat && step === 2) message = TEXT[language].productComplete;
    else if (!invalidFormat && step === 3 && first.name === 'response') message = TEXT[language].response;
    else if (!invalidFormat && step === 3 && first.name === 'status') message = TEXT[language].status;
    else if (!invalidFormat && step === 4) message = TEXT[language].followup;
    else if (!invalidFormat && step === 5) message = TEXT[language].signature;
    showToast(message, true);
    first.focus();
    return false;
  }

  function collectRecord() {
    const data = {};
    new FormData(form).forEach((value, key) => {
      if (key === 'productName' || key === 'productForm' || key === 'productQuantity' || key === 'productFrequency' || key === 'website') return;
      if (key === 'acknowledged') { data.acknowledged = value === 'on'; return; }
      if (key === 'channel' || key === 'category' || key === 'response' || key === 'nextAction') {
        if (!data[key]) data[key] = [];
        data[key].push(value);
      } else data[key] = value;
    });
    data.products = [...document.querySelectorAll('.product-row')].map((row) => ({
      name: row.querySelector('[name="productName"]').value.trim(),
      form: row.querySelector('[name="productForm"]').value,
      estimatedQuantity: row.querySelector('[name="productQuantity"]').value.trim(),
      purchaseFrequency: row.querySelector('[name="productFrequency"]').value
    })).filter((item) => item.name || item.form || item.estimatedQuantity || item.purchaseFrequency);
    data.recordType = 'Business Engagement & Buyer Interest Record';
    data.createdAt = new Date().toISOString();
    return data;
  }

  function translateValues(group, values) {
    return (values || []).map((value) => (VALUE_TEXT[group] && VALUE_TEXT[group][value] ? VALUE_TEXT[group][value][language === 'hi' ? 0 : 1] : value)).join(', ') || '—';
  }
  function oneValue(group, value) {
    return VALUE_TEXT[group] && VALUE_TEXT[group][value] ? VALUE_TEXT[group][value][language === 'hi' ? 0 : 1] : value || '—';
  }
  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function printableValue(value) { return escapeHTML(value || '—').replace(/\n/g, '<br>'); }

  function makePrintRecord(data) {
    const labels = {
      header: 'AUSHADHIYOG PVT. LTD.', subtitle: 'व्यावसायिक संपर्क एवं खरीदार रुचि अभिलेख', buyer: 'खरीदार / संस्था का विवरण', products: 'उत्पाद एवं संभावित मांग', product: 'उत्पाद', form: 'स्वरूप', quantity: 'संभावित मात्रा', frequency: 'खरीद आवृत्ति', quality: 'गुणवत्ता / तकनीकी विनिर्देश', interest: 'खरीदार रुचि एवं वर्तमान स्थिति', response: 'प्रतिक्रिया', status: 'वर्तमान स्थिति', notes: 'संक्षिप्त टिप्पणी', follow: 'आगामी कार्रवाई (Follow-up)', action: 'अगला कदम', date: 'अगली संपर्क तिथि', rep: 'जिम्मेदार प्रतिनिधि', declaration: 'घोषणा एवं पुष्टि', noPo: 'यह अभिलेख केवल व्यावसायिक बातचीत एवं प्रारंभिक रुचि के लिए है; यह खरीद आदेश या निश्चित प्रतिबद्धता नहीं है।', buyerRep: 'खरीदार प्रतिनिधि', companyRep: 'कंपनी प्रतिनिधि (Aushadhiyog)', contact: 'संपर्क व्यक्ति', company: 'संस्था / कंपनी', city: 'स्थान / शहर', category: 'श्रेणी', phone: 'मोबाइल', email: 'ईमेल', designation: 'पदनाम', record: 'अभिलेख संख्या', channel: 'संपर्क माध्यम', dateLabel: 'तिथि', signature: 'हस्ताक्षर', disclaimer: 'प्रारंभिक रुचि का अभिलेख—यह खरीद आदेश नहीं है।'
    };
    const rows = data.products.map((item, index) => `<tr><td>${index + 1}</td><td>${printableValue(item.name)}</td><td>${printableValue(oneValue('form', item.form))}</td><td>${printableValue(item.estimatedQuantity)}</td><td>${printableValue(oneValue('frequency', item.purchaseFrequency))}</td></tr>`).join('');
    document.getElementById('printRecordContent').innerHTML = `
      <div class="print-head"><h1>${labels.header}</h1><p>${labels.subtitle}</p><p>aushadhiyog@gmail.com · +91 70040 70520</p></div>
      <div class="print-meta"><div><b>${labels.dateLabel}:</b> ${printableValue(data.recordDate)}</div>${data.recordId ? `<div><b>${labels.record}:</b> ${escapeHTML(data.recordId)}</div>` : ''}<div><b>${labels.channel}:</b> ${printableValue(translateValues('channel', data.channel))}</div></div>
      <h2 class="print-title">1. ${labels.buyer}</h2><div class="print-meta"><div><b>${labels.company}:</b> ${printableValue(data.buyerName)}</div><div><b>${labels.city}:</b> ${printableValue(data.location)}</div><div><b>${labels.category}:</b> ${printableValue(translateValues('category', data.category))}${data.otherCategory ? ` · ${printableValue(data.otherCategory)}` : ''}</div><div><b>${labels.contact}:</b> ${printableValue(data.contactPerson)}${data.designation ? ` · ${printableValue(data.designation)}` : ''}</div><div><b>${labels.phone}:</b> ${printableValue(data.phone)}</div><div><b>${labels.email}:</b> ${printableValue(data.email)}</div></div>
      <h2 class="print-title">2. ${labels.products}</h2><table><thead><tr><th>#</th><th>${labels.product}</th><th>${labels.form}</th><th>${labels.quantity}</th><th>${labels.frequency}</th></tr></thead><tbody>${rows}</tbody></table><p><b>${labels.quality}:</b> ${printableValue(data.qualityRequirements)}</p>
      <h2 class="print-title">3. ${labels.interest}</h2><p><b>${labels.response}:</b> ${printableValue(translateValues('response', data.response))}</p><p><b>${labels.status}:</b> ${printableValue(oneValue('status', data.status))}</p><p><b>${labels.notes}:</b> ${printableValue(data.notes)}</p>
      <h2 class="print-title">4. ${labels.follow}</h2><p><b>${labels.action}:</b> ${printableValue(translateValues('nextAction', data.nextAction))}</p><p><b>${labels.date}:</b> ${printableValue(data.nextContactDate)} &nbsp;&nbsp; <b>${labels.rep}:</b> ${printableValue(data.responsibleRep)}</p>
      <h2 class="print-title">5. ${labels.declaration}</h2><p>${labels.noPo}</p><div class="print-signatures"><div><b>${labels.companyRep}:</b><br>${printableValue(data.companyRep)}<br>${labels.signature}: ${printableValue(data.companySignature)}<br>${labels.dateLabel}: ${printableValue(data.companySignDate)}</div><div><b>${labels.buyerRep}:</b><br>${printableValue(data.buyerRep)}<br>${labels.signature}: ${printableValue(data.buyerSignature)}<br>${labels.dateLabel}: ${printableValue(data.buyerSignDate)}</div></div>
      <p class="print-foot">${labels.disclaimer} · Aushadhiyog Pvt. Ltd.</p>`;
  }

  function persistDraft() {
    try {
      const values = {};
      [...form.elements].forEach((field) => {
        if (!field.name) return;
        if (field.type === 'checkbox' || field.type === 'radio') {
          if (!values[field.name]) values[field.name] = [];
          if (field.checked) values[field.name].push(field.value);
        } else if (!['submit', 'button'].includes(field.type) && !['productName', 'productForm', 'productQuantity', 'productFrequency'].includes(field.name)) values[field.name] = field.value;
      });
      values.products = [...document.querySelectorAll('.product-row')].map((row) => ({ name: row.querySelector('[name="productName"]').value, form: row.querySelector('[name="productForm"]').value, quantity: row.querySelector('[name="productQuantity"]').value, frequency: row.querySelector('[name="productFrequency"]').value }));
      values.currentStep = currentStep;
      storageSet(DRAFT_KEY, JSON.stringify(values));
    } catch (error) { /* Private browsing or a full storage quota should not block form use. */ }
  }

  function restoreDraft() {
    try {
      const saved = JSON.parse(storageGet(DRAFT_KEY) || 'null');
      if (!saved) return;
      Object.entries(saved).forEach(([name, value]) => {
        if (name === 'products' || name === 'currentStep') return;
        const fields = [...form.querySelectorAll(`[name="${CSS.escape(name)}"]`)];
        fields.forEach((field) => {
          if (field.type === 'checkbox' || field.type === 'radio') field.checked = Array.isArray(value) && value.includes(field.value);
          else if (typeof value === 'string') field.value = value;
        });
      });
      const recordDate = document.getElementById('recordDate');
      if (/^\d{4}-\d{2}-\d{2}$/.test(recordDate.value)) recordDate.value = formatRecordDate(recordDate.value);
      if (Array.isArray(saved.products) && saved.products.length) {
        document.getElementById('productRows').replaceChildren();
        saved.products.slice(0, 6).forEach((item) => addProductRow(item));
      }
      currentStep = Math.min(TOTAL_STEPS, Math.max(1, Number(saved.currentStep) || 1));
    } catch (error) { try { localStorage.removeItem(DRAFT_KEY); } catch (storageError) { /* Ignore unavailable storage. */ } }
  }

  document.querySelectorAll('.language-btn').forEach((button) => button.addEventListener('click', () => applyLanguage(button.dataset.lang)));
  document.getElementById('addProduct').addEventListener('click', () => {
    interactedSteps.add(2);
    addProductRow();
    updateStepUI();
    persistDraft();
    document.querySelector('.product-row:last-child [name="productName"]').focus();
  });
  document.getElementById('nextStep').addEventListener('click', () => {
    reviewedSteps.add(currentStep);
    currentStep = Math.min(TOTAL_STEPS, currentStep + 1);
    updateStepUI();
    persistDraft();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('prevStep').addEventListener('click', () => {
    reviewedSteps.add(currentStep);
    currentStep = Math.max(1, currentStep - 1);
    updateStepUI();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('.step-tab').forEach((tab) => tab.addEventListener('click', () => {
    const target = Number(tab.dataset.stepTarget);
    if (target !== currentStep) reviewedSteps.add(currentStep);
    currentStep = target;
    updateStepUI();
    persistDraft();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const onFormChange = (event) => {
    const section = event.target.closest('.form-step');
    if (section) interactedSteps.add(Number(section.dataset.step));
    else if (['recordDate', 'channel'].includes(event.target.name)) interactedSteps.add(1);
    updateStepUI();
    persistDraft();
  };
  form.addEventListener('input', onFormChange);
  form.addEventListener('change', onFormChange);

  async function renderPdfBlob(record) {
    if (typeof window.html2canvas !== 'function' || typeof window.jspdf?.jsPDF !== 'function') {
      throw new Error('PDF tools did not load. Please reload and try again.');
    }
    makePrintRecord(record);
    const source = document.createElement('div');
    source.className = 'pdf-print-source';
    source.id = 'buyerPdfRenderSource';
    source.style.cssText = 'display:block!important;position:fixed;left:0;top:0;width:780px;background:#fff;padding:36px;z-index:99998';
    source.innerHTML = document.getElementById('printRecordContent').innerHTML;
    document.body.dataset.pdfStatus = language === 'hi' ? 'PDF पूर्वावलोकन तैयार हो रहा है…' : 'Preparing PDF preview…';
    document.body.classList.add('pdf-generating');
    document.body.appendChild(source);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const rendered = await window.html2canvas(source, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: Math.max(window.innerWidth, source.scrollWidth),
        windowHeight: Math.max(window.innerHeight, source.scrollHeight)
      });
      if (!rendered.width || !rendered.height) throw new Error('The PDF page could not be rendered. Please try again.');

      const marginMm = 10;
      const printableWidthMm = 190;
      const printableHeightMm = 277;
      const pixelsPerMm = rendered.width / printableWidthMm;
      const segmentHeightPx = Math.max(1, Math.floor(printableHeightMm * pixelsPerMm));
      const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      pdf.setProperties({ title: 'Buyer Interest & Engagement Record', subject: 'Aushadhiyog buyer record' });

      for (let top = 0, pageIndex = 0; top < rendered.height; top += segmentHeightPx, pageIndex += 1) {
        if (pageIndex > 0) pdf.addPage();
        const pageHeightPx = Math.min(segmentHeightPx, rendered.height - top);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = rendered.width;
        pageCanvas.height = pageHeightPx;
        pageCanvas.getContext('2d', { alpha: false }).drawImage(
          rendered, 0, top, rendered.width, pageHeightPx, 0, 0, rendered.width, pageHeightPx
        );
        const pageHeightMm = pageHeightPx / pixelsPerMm;
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', marginMm, marginMm, printableWidthMm, pageHeightMm, undefined, 'FAST');
      }
      return pdf.output('blob');
    } finally {
      source.remove();
      document.body.classList.remove('pdf-generating');
      delete document.body.dataset.pdfStatus;
    }
  }

  async function postSubmission(body) {
    const response = await fetch(SUBMIT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLIC_KEY, Authorization: `Bearer ${SUPABASE_ANON_JWT}` },
      body: JSON.stringify({ ...body, website: form.elements.website?.value || '' })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.error || `Submission failed (${response.status})`); error.data = result; throw error; }
    return result;
  }

  async function renderPreviewPage() {
    if (!previewPdfDocument) return;
    if (previewRenderTask) {
      try { previewRenderTask.cancel(); } catch (_) { /* A finished render needs no cancellation. */ }
    }
    const page = await previewPdfDocument.getPage(previewPageNumber);
    const canvas = document.getElementById('pdfPreviewCanvas');
    const viewportBox = document.getElementById('pdfPreviewViewport');
    const baseViewport = page.getViewport({ scale: 1 });
    const displayWidth = Math.max(1, Math.min(420, viewportBox.clientWidth - 24));
    const viewport = page.getViewport({ scale: displayWidth / baseViewport.width });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(viewport.width * pixelRatio);
    canvas.height = Math.ceil(viewport.height * pixelRatio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const context = canvas.getContext('2d', { alpha: false });
    previewRenderTask = page.render({
      canvasContext: context,
      viewport,
      transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0],
      background: '#ffffff'
    });
    try {
      await previewRenderTask.promise;
    } finally {
      previewRenderTask = null;
    }
    document.getElementById('previewPageLabel').textContent = language === 'hi'
      ? `पृष्ठ ${previewPageNumber} / ${previewPdfDocument.numPages}`
      : `Page ${previewPageNumber} of ${previewPdfDocument.numPages}`;
    document.getElementById('previewPrev').disabled = previewPageNumber <= 1;
    document.getElementById('previewNext').disabled = previewPageNumber >= previewPdfDocument.numPages;
  }

  async function showPreview() {
    const loading = document.getElementById('previewLoading');
    const shell = document.getElementById('pdfPreviewShell');
    const canvas = document.getElementById('pdfPreviewCanvas');
    const fallback = document.getElementById('pdfPreviewFallback');
    loading.hidden = false;
    shell.hidden = true;
    canvas.hidden = false;
    fallback.hidden = true;
    if (previewPdfDocument) {
      try { await previewPdfDocument.destroy(); } catch (_) { /* Ignore stale preview cleanup errors. */ }
      previewPdfDocument = null;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const blob = await renderPdfBlob(collectRecord());
    previewUrl = URL.createObjectURL(blob);
    document.getElementById('downloadPreview').href = previewUrl;
    shell.hidden = false;
    previewPageNumber = 1;
    try {
      if (!window.pdfjsLib) throw new Error('PDF.js was unavailable');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      previewPdfDocument = await window.pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      await renderPreviewPage();
      document.getElementById('pdfPreviewViewport').hidden = false;
      document.querySelector('.pdf-preview-toolbar').hidden = previewPdfDocument.numPages <= 1;
    } catch (error) {
      console.warn('Could not render the inline PDF page; using browser preview instead.', error);
      canvas.hidden = true;
      document.getElementById('pdfPreviewViewport').hidden = true;
      document.querySelector('.pdf-preview-toolbar').hidden = true;
      fallback.src = `${previewUrl}#toolbar=0&navpanes=0&view=FitH`;
      fallback.hidden = false;
    } finally {
      loading.hidden = true;
    }
  }

  document.getElementById('previewPrev').addEventListener('click', async () => {
    if (previewPageNumber <= 1) return;
    previewPageNumber -= 1;
    try { await renderPreviewPage(); } catch (error) { console.error('Could not render PDF preview page', error); }
  });
  document.getElementById('previewNext').addEventListener('click', async () => {
    if (!previewPdfDocument || previewPageNumber >= previewPdfDocument.numPages) return;
    previewPageNumber += 1;
    try { await renderPreviewPage(); } catch (error) { console.error('Could not render PDF preview page', error); }
  });
  let previewResizeTimer;
  window.addEventListener('resize', () => {
    if (!previewPdfDocument || document.getElementById('pdfPreviewShell').hidden) return;
    clearTimeout(previewResizeTimer);
    previewResizeTimer = setTimeout(() => renderPreviewPage().catch((error) => console.error('Could not resize PDF preview', error)), 120);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    for (let step = 1; step <= TOTAL_STEPS; step++) reviewedSteps.add(step);
    for (let step = 1; step <= TOTAL_STEPS; step++) {
      currentStep = step;
      updateStepUI();
      if (!validateStep(step)) {
        document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    persistDraft();
    pendingRequestKey = pendingRequestKey || crypto.randomUUID();
    try { sessionStorage.setItem('aushadhiyog_pending_buyer_request', pendingRequestKey); } catch (_) { /* optional */ }
    document.getElementById('recordReady').hidden = false;
    try { await showPreview(); }
    catch (error) { document.getElementById('submitBuyer').disabled = true; showToast(error.message, true); }
    document.getElementById('recordReady').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  document.getElementById('submitBuyer').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!pendingRequestKey) pendingRequestKey = crypto.randomUUID();
    button.disabled = true;
    const label = button.querySelector('span');
    const original = label.textContent;
    label.textContent = language === 'hi' ? 'जमा किया जा रहा है…' : 'Submitting…';
    try {
      const baseRecord = collectRecord();
      const registered = await postSubmission({ action: 'register', requestKey: pendingRequestKey, payload: baseRecord });
      const record = { ...baseRecord, recordId: registered.record_number };
      const pdfBlob = await renderPdfBlob(record);
      const bytes = new Uint8Array(await pdfBlob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      await postSubmission({ action: 'send_pdf', requestKey: pendingRequestKey, recordNumber: registered.record_number, pdfBase64: btoa(binary) });
      try { localStorage.removeItem(DRAFT_KEY); } catch (_) { /* optional */ }
      label.textContent = language === 'hi' ? 'जमा हो गया: ' + registered.record_number : 'Submitted: ' + registered.record_number;
      showToast(language === 'hi' ? `अभिलेख ${registered.record_number} सफलतापूर्वक Telegram पर भेजा गया।` : `Record ${registered.record_number} was sent to Telegram.`);
      pendingRequestKey = null;
      allocatedRecordNumber = null;
      try { sessionStorage.removeItem('aushadhiyog_pending_buyer_request'); sessionStorage.removeItem('aushadhiyog_registered_buyer_number'); } catch (_) { /* optional */ }
    } catch (error) {
      if (error.data?.registered && error.data.recordNumber) {
        allocatedRecordNumber = error.data.recordNumber;
        try { sessionStorage.setItem('aushadhiyog_registered_buyer_number', allocatedRecordNumber); } catch (_) { /* optional */ }
        error.message = `${error.message} (${language === 'hi' ? 'अभिलेख' : 'record'} ${allocatedRecordNumber})`;
      }
      showToast(error.message, true);
      label.textContent = original;
      button.disabled = false;
    }
  });
  document.getElementById('editRecord').addEventListener('click', () => {
    if (allocatedRecordNumber) {
      showToast(language === 'hi' ? `अभिलेख ${allocatedRecordNumber} जमा हो चुका है। Telegram भेजने के लिए इसी विवरण के साथ फिर प्रयास करें।` : `Record ${allocatedRecordNumber} is already registered. Retry Telegram delivery with the same details.`, true);
      return;
    }
    document.getElementById('recordReady').hidden = true;
    document.getElementById('submitBuyer').disabled = false;
    if (previewPdfDocument) {
      try { previewPdfDocument.destroy(); } catch (_) { /* Ignore stale preview cleanup errors. */ }
      previewPdfDocument = null;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    currentStep = 1;
    updateStepUI();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('recordDate').value = formatRecordDate(dateToday());
  addProductRow();
  restoreDraft();
  updateStepUI();
  applyLanguage(language);
})();
