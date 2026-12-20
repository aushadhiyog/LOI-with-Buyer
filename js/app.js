(() => {
  'use strict';

  const form = document.getElementById('buyerForm');
  if (!form) return;
  const TOTAL_STEPS = 5;
  const DRAFT_KEY = 'aushadhiyog_buyer_interest_draft_v1';
  const LANG_KEY = 'aushadhiyog_buyer_language';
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
    document.getElementById('progressBar').style.width = `${(currentStep / TOTAL_STEPS) * 100}%`;
    document.getElementById('stepCount').textContent = `${currentStep} / ${TOTAL_STEPS}`;
    document.getElementById('prevStep').hidden = currentStep === 1;
    document.getElementById('nextStep').hidden = currentStep === TOTAL_STEPS;
    document.getElementById('reviewBtn').hidden = currentStep !== TOTAL_STEPS;
  }

  function isStepComplete(step) {
    const section = document.querySelector(`.form-step[data-step="${step}"]`);
    if (!section) return false;
    const value = (name) => (section.querySelector(`[name="${name}"]`)?.value || '').trim();
    const checked = (name) => Boolean(section.querySelector(`[name="${name}"]:checked`));
    const controlsValid = [...section.querySelectorAll('input,select,textarea')]
      .filter((field) => field.value && field.type !== 'checkbox' && field.type !== 'radio')
      .every((field) => field.checkValidity());
    if (!controlsValid) return false;
    if (step === 1) {
      const phone = section.querySelector('[name="phone"]');
      const digits = phone ? phone.value.replace(/\D/g, '').length : 0;
      const recordDate = document.getElementById('recordDate');
      return Boolean(parseRecordDate(recordDate.value) && recordDate.checkValidity() && value('buyerName') && value('location') && value('contactPerson') && digits >= 10 && digits <= 15 && phone.checkValidity() && form.querySelector('[name="channel"]:checked') && checked('category'));
    }
    if (step === 2) {
      const rows = [...document.querySelectorAll('.product-row')];
      const started = rows.filter((row) => [...row.querySelectorAll('input,select')].some((field) => field.value.trim()));
      return Boolean(started.length && rows[0]?.querySelector('[name="productName"]').value.trim() && started.every((row) => row.querySelector('[name="productName"]').value.trim() && row.querySelector('[name="productForm"]').value && row.querySelector('[name="productQuantity"]').value.trim() && row.querySelector('[name="productFrequency"]').value));
    }
    if (step === 3) return checked('response') && checked('status');
    if (step === 4) return checked('nextAction') && Boolean(value('nextContactDate') && value('responsibleRep'));
    if (step === 5) return checked('acknowledged') && Boolean(value('companyRep') && value('companySignature') && value('buyerRep') && value('buyerSignature'));
    return false;
  }

  function validateStep(step) {
    const section = document.querySelector(`.form-step[data-step="${step}"]`);
    for (const field of section.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]),select,textarea')) {
      if (field.value && !field.checkValidity()) {
        showToast(TEXT[language].invalid, true);
        field.focus();
        return false;
      }
    }
    const requiredFields = [...section.querySelectorAll('input[required],select[required],textarea[required]')];
    for (const field of requiredFields) {
      if (field.type === 'radio') {
        if (!section.querySelector(`input[name="${CSS.escape(field.name)}"]:checked`)) {
          showToast(TEXT[language].status, true);
          field.focus();
          return false;
        }
        continue;
      }
      if (field.type === 'checkbox') {
        if (!field.checked) {
          showToast(TEXT[language].required, true);
          field.focus();
          return false;
        }
        continue;
      }
      if (!field.value.trim()) {
        showToast(TEXT[language].required, true);
        field.focus();
        return false;
      }
      if (field.name === 'phone') {
        const digitCount = field.value.replace(/\D/g, '').length;
        if (digitCount < 10 || digitCount > 15) {
          showToast(TEXT[language].invalid, true);
          field.focus();
          return false;
        }
      }
      if (!field.checkValidity()) {
        showToast(TEXT[language].invalid, true);
        field.focus();
        return false;
      }
    }
    if (step === 1) {
      const recordDate = document.getElementById('recordDate');
      if (!parseRecordDate(recordDate.value) || !recordDate.checkValidity()) {
        showToast(recordDate.value ? TEXT[language].invalid : TEXT[language].required, true);
        recordDate.focus();
        return false;
      }
      if (!form.querySelector('[name="channel"]:checked')) {
        showToast(TEXT[language].channel, true);
        form.querySelector('[name="channel"]').focus();
        return false;
      }
      if (!section.querySelector('[name="category"]:checked')) {
        showToast(TEXT[language].category, true);
        section.querySelector('[name="category"]').focus();
        return false;
      }
    }
    if (step === 3 && !section.querySelector('[name="response"]:checked')) {
      showToast(TEXT[language].response, true);
      section.querySelector('[name="response"]').focus();
      return false;
    }
    if (step === 4) {
      const missingAction = !section.querySelector('[name="nextAction"]:checked');
      const missingDate = !section.querySelector('[name="nextContactDate"]').value;
      const missingRep = !section.querySelector('[name="responsibleRep"]').value.trim();
      if (missingAction || missingDate || missingRep) {
        showToast(TEXT[language].followup, true);
        const focusTarget = missingAction ? section.querySelector('[name="nextAction"]') : missingDate ? section.querySelector('[name="nextContactDate"]') : section.querySelector('[name="responsibleRep"]');
        focusTarget.focus();
        return false;
      }
    }
    if (step === 2) {
      const rows = [...document.querySelectorAll('.product-row')];
      const filledRows = rows.filter((row) => [...row.querySelectorAll('input,select')].some((field) => field.value.trim()));
      if (!filledRows.length || !rows[0].querySelector('[name="productName"]').value.trim()) {
        showToast(TEXT[language].product, true);
        rows[0].querySelector('[name="productName"]').focus();
        return false;
      }
      for (const row of filledRows) {
        const name = row.querySelector('[name="productName"]');
        const productForm = row.querySelector('[name="productForm"]');
        const quantity = row.querySelector('[name="productQuantity"]');
        const frequency = row.querySelector('[name="productFrequency"]');
        if (!name.value.trim() || !productForm.value || !quantity.value.trim() || !frequency.value) {
          showToast(TEXT[language].productComplete, true);
          ( !name.value.trim() ? name : !productForm.value ? productForm : !quantity.value.trim() ? quantity : frequency).focus();
          return false;
        }
      }
    }
    return true;
  }

  function collectRecord() {
    const data = {};
    new FormData(form).forEach((value, key) => {
      if (key === 'productName' || key === 'productForm' || key === 'productQuantity' || key === 'productFrequency') return;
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
    const labels = language === 'hi' ? {
      header: 'AUSHADHIYOG PVT. LTD.', subtitle: 'व्यावसायिक संपर्क एवं खरीदार रुचि अभिलेख', buyer: 'खरीदार / संस्था का विवरण', products: 'उत्पाद एवं संभावित मांग', product: 'उत्पाद', form: 'स्वरूप', quantity: 'संभावित मात्रा', frequency: 'खरीद आवृत्ति', quality: 'गुणवत्ता / तकनीकी विनिर्देश', interest: 'खरीदार रुचि एवं वर्तमान स्थिति', response: 'प्रतिक्रिया', status: 'वर्तमान स्थिति', notes: 'संक्षिप्त टिप्पणी', follow: 'आगामी कार्रवाई (Follow-up)', action: 'अगला कदम', date: 'अगली संपर्क तिथि', rep: 'जिम्मेदार प्रतिनिधि', declaration: 'घोषणा एवं पुष्टि', noPo: 'यह अभिलेख केवल व्यावसायिक बातचीत एवं प्रारंभिक रुचि के लिए है; यह खरीद आदेश या निश्चित प्रतिबद्धता नहीं है।', buyerRep: 'खरीदार प्रतिनिधि', companyRep: 'कंपनी प्रतिनिधि (Aushadhiyog)', contact: 'संपर्क व्यक्ति', company: 'संस्था / कंपनी', city: 'स्थान / शहर', category: 'श्रेणी', phone: 'मोबाइल', email: 'ईमेल', designation: 'पदनाम', record: 'अभिलेख संख्या', channel: 'संपर्क माध्यम', dateLabel: 'तिथि', signature: 'हस्ताक्षर', disclaimer: 'प्रारंभिक रुचि का अभिलेख—यह खरीद आदेश नहीं है।'
    } : {
      header: 'AUSHADHIYOG PVT. LTD.', subtitle: 'Business Engagement & Buyer Interest Record', buyer: 'Buyer / organisation details', products: 'Products & potential demand', product: 'Product', form: 'Form', quantity: 'Estimated quantity', frequency: 'Purchase frequency', quality: 'Quality / technical specifications', interest: 'Buyer interest & current status', response: 'Response', status: 'Current status', notes: 'Brief notes', follow: 'Next steps (follow-up)', action: 'Next action', date: 'Next contact date', rep: 'Responsible representative', declaration: 'Declaration & sign-off', noPo: 'This record is only for noting a business conversation and preliminary interest; it is not a purchase order or binding commitment.', buyerRep: 'Buyer representative', companyRep: 'Company representative (Aushadhiyog)', contact: 'Contact person', company: 'Organisation / company', city: 'Location / city', category: 'Category', phone: 'Mobile', email: 'Email', designation: 'Designation', record: 'Record number', channel: 'Contact channel', dateLabel: 'Record date', signature: 'Typed acknowledgement', disclaimer: 'Preliminary interest record—not a purchase order.'
    };
    const rows = data.products.map((item, index) => `<tr><td>${index + 1}</td><td>${printableValue(item.name)}</td><td>${printableValue(oneValue('form', item.form))}</td><td>${printableValue(item.estimatedQuantity)}</td><td>${printableValue(oneValue('frequency', item.purchaseFrequency))}</td></tr>`).join('');
    document.getElementById('printRecordContent').innerHTML = `
      <div class="print-head"><h1>${labels.header}</h1><p>${labels.subtitle}</p><p>aushadhiyog@gmail.com · +91 70040 70520</p></div>
      <div class="print-meta"><div><b>${labels.dateLabel}:</b> ${printableValue(data.recordDate)}</div><div><b>${labels.record}:</b> ${escapeHTML(data.recordId || '')}</div><div><b>${labels.channel}:</b> ${printableValue(translateValues('channel', data.channel))}</div></div>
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
      const recordNumber = document.getElementById('recordId');
      if (/^AUS-BIR-\d{4}-[A-Z0-9]{6}$/.test(recordNumber.value)) recordNumber.value = '';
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
  const brochureModal = document.getElementById('brochureModal');
  const brochureBackdrop = document.getElementById('brochureBackdrop');
  const closeBrochure = () => {
    brochureModal.classList.remove('open');
    brochureModal.setAttribute('aria-hidden', 'true');
    brochureBackdrop.classList.remove('open');
    document.body.style.overflow = '';
  };
  document.getElementById('openBrochure').addEventListener('click', (event) => {
    event.preventDefault();
    brochureModal.classList.add('open');
    brochureModal.setAttribute('aria-hidden', 'false');
    brochureBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.getElementById('closeBrochure').focus();
  });
  document.getElementById('closeBrochure').addEventListener('click', closeBrochure);
  brochureBackdrop.addEventListener('click', closeBrochure);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && brochureModal.classList.contains('open')) closeBrochure(); });
  document.getElementById('addProduct').addEventListener('click', () => {
    interactedSteps.add(2);
    addProductRow();
    updateStepUI();
    persistDraft();
    document.querySelector('.product-row:last-child [name="productName"]').focus();
  });
  document.getElementById('nextStep').addEventListener('click', () => {
    if (interactedSteps.has(currentStep)) reviewedSteps.add(currentStep);
    currentStep = Math.min(TOTAL_STEPS, currentStep + 1);
    updateStepUI();
    persistDraft();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('prevStep').addEventListener('click', () => {
    if (interactedSteps.has(currentStep)) reviewedSteps.add(currentStep);
    currentStep = Math.max(1, currentStep - 1);
    updateStepUI();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('.step-tab').forEach((tab) => tab.addEventListener('click', () => {
    const target = Number(tab.dataset.stepTarget);
    if (target !== currentStep && interactedSteps.has(currentStep)) reviewedSteps.add(currentStep);
    currentStep = target;
    updateStepUI();
    persistDraft();
    document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const onFormChange = (event) => {
    const section = event.target.closest('.form-step');
    if (section) interactedSteps.add(Number(section.dataset.step));
    else if (['recordDate', 'recordId', 'channel'].includes(event.target.name)) interactedSteps.add(1);
    updateStepUI();
    persistDraft();
  };
  form.addEventListener('input', onFormChange);
  form.addEventListener('change', onFormChange);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    for (let step = 1; step <= TOTAL_STEPS; step++) {
      reviewedSteps.add(step);
      currentStep = step;
      updateStepUI();
      if (!validateStep(step)) {
        document.querySelector('.form-shell').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    persistDraft();
    document.getElementById('recordReady').hidden = false;
    showToast(TEXT[language].generic);
    document.getElementById('recordReady').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  document.getElementById('downloadRecord').addEventListener('click', () => {
    const record = collectRecord();
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${record.recordId || 'buyer-interest-record'}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(TEXT[language].saved);
  });
  document.getElementById('printButton').addEventListener('click', () => {
    makePrintRecord(collectRecord());
    document.body.classList.add('printing');
    window.print();
    setTimeout(() => document.body.classList.remove('printing'), 800);
  });
  document.getElementById('editRecord').addEventListener('click', () => {
    document.getElementById('recordReady').hidden = true;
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
