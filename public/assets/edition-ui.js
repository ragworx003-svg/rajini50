// Readable UI for the two editions. The existing application supplies its React runtime.
import { createLaunchUI } from './launch-ui.js';

export const editions = [
  {id:'english', language:'English', lang:'en', title:'21 Powerful Management Principles', subtitle:'For Business, Leadership and Life.', publisher:'Inkscribe Publishing Pvt. Ltd.', pages:148, isbn:'978-1-971939-98-8', cover:'/books/english/cover-front.webp'},
  {id:'tamil', language:'தமிழ் · Tamil', lang:'ta', title:'வெற்றிக்கு ஒரு தனி வழி!', subtitle:'ரஜினியிடமிருந்து கற்க வேண்டிய 21 மேலாண்மை கொள்கைகள்', publisher:'மின்கவி · Min E Kavi', pages:230, isbn:'978-93-6274-038-0', cover:'/books/tamil/cover-wrap.jpg'}
];

// Replace these ISBN search destinations with direct product pages when available.
export const purchaseLinks = {
  amazon: 'https://www.amazon.in/s?k=9781971939988',
  inkscribe: 'https://store.theinkscribe.com/search?q=9781971939988'
};

export function createEditionUI(React, store, useBook) {
  const h=React.createElement;
  function select(id, navigate=false) {
    if (location.pathname === '/buy' || location.pathname.endsWith('/buy.html')) {
      location.assign(`/?edition=${encodeURIComponent(id)}#inside`);
      return;
    }
    if(store.get().edition!==id) store.set({edition:id,ready:false,activeSpread:0});
    if(navigate) {
      const target=document.getElementById('inside');
      target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      history.replaceState(null,'','#inside');
    }
  }
  function Cover({book,small=false}) {
    return h('div',{className:`edition-cover ${book.id}${small?' compact':''}`},
      h('img',{src:book.cover,alt:`${book.language} edition — ${book.title}`,decoding:'async',loading:small?'lazy':'eager',width:book.id==='tamil'?1600:1351,height:book.id==='tamil'?1201:2048}));
  }
  function Hero() {
    return h('section',{id:'top','data-pose':'hero',className:'edition-hero','aria-labelledby':'edition-hero-title'},
      h('div',{className:'edition-intro'},
        h('p',{className:'eyebrow'},'SM. Palaniappan · 50 years of inspiration'),
        h('h1',{id:'edition-hero-title',className:'display'},'One journey. Two languages.'),
        h('p',{className:'edition-lead'},'21 lessons for business, leadership and life, inspired by Rajinikanth. Discover the book in English or Tamil.'),
        h('p',{className:'edition-tamil-note',lang:'ta'},'உங்கள் மொழியில் படியுங்கள் — ஆங்கிலம் அல்லது தமிழ்.')),
      h('div',{className:'edition-grid'},editions.map(book=>h('article',{key:book.id,className:'edition-card','aria-labelledby':`${book.id}-title`},
        h('div',{className:'edition-cover-stage'},h(Cover,{book})),
        h('div',{className:'edition-card-copy'},
          h('p',{className:'edition-language'},book.language),
          h('h2',{id:`${book.id}-title`,className:'display',lang:book.lang},book.title),
          h('p',{className:'edition-subtitle',lang:book.lang},book.subtitle),
          h('button',{className:'edition-button',onClick:()=>select(book.id,true)},`Explore ${book.id==='tamil'?'Tamil':'English'}`,h('span',{'aria-hidden':true},' →')),
          h('p',{className:'edition-preview-note'},'3D book preview · Selected pages'))))),
      h('a',{className:'edition-more',href:'#chapters'},'Discover the 21 principles ↓'));
  }
  function Selector() {
    const active=useBook(s=>s.edition);
    const ready=useBook(s=>s.ready);
    const mode=useBook(s=>s.mode);
    return h('div',{className:'edition-selector'},
      h('p',{className:'edition-selector-label'},'Choose your preview language'),
      h('div',{className:'edition-tabs',role:'group','aria-label':'Book preview language'},editions.map(book=>h('button',{key:book.id,type:'button','aria-pressed':active===book.id,onClick:()=>select(book.id)},book.language))),
      h('p',{className:'edition-status',role:'status','aria-live':'polite'},`${active==='tamil'?'Tamil · தமிழ்':'English'} edition${mode==='3d'&&!ready?' · Loading preview…':' · Selected pages'}`));
  }
  function PreviewHeading() {
    return h('div',{className:'edition-preview-heading'},h('p',{className:'eyebrow text-star'},'Inside the books'),h('h2',{id:'inside-title',className:'display'},'Explore in your language.'),h(Selector));
  }
  function Purchase() {
    const onBuyPage=location.pathname==='/buy'||location.pathname.endsWith('/buy.html');
    const [checkout,setCheckout]=React.useState(onBuyPage&&location.hash==='#tamil');
    const [currentPrice,setCurrentPrice]=React.useState(null);
    const [orderReady,setOrderReady]=React.useState(false);
    const [saveStatus,setSaveStatus]=React.useState('idle');
    const [paymentMessage,setPaymentMessage]=React.useState('');
    const [order,setOrder]=React.useState(null);
    const [quantity,setQuantity]=React.useState(1);
    async function saveOrderDetails(data) {
      setSaveStatus('saving');
      const result=window.bookOrderSubmit?await window.bookOrderSubmit(data):{status:'not_configured'};
      if(result.status==='saved') {
        data.orderReference=result.reference;
        data.unitPricePaise=result.unitPricePaise;
        data.totalPricePaise=result.totalPricePaise;
        setOrder({...data});
      }
      setSaveStatus(result.status);
    }
    async function startTamilPayment() {
      if(!order?.orderReference||saveStatus!=='saved')return;
      setPaymentMessage('');
      setSaveStatus('starting_payment');
      try {
        const createResponse=await fetch('/api/create-order',{
          method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({orderReference:order.orderReference})
        });
        const checkoutOrder=await createResponse.json().catch(()=>({}));
        if(!createResponse.ok)throw new Error(checkoutOrder.error||'Could not start checkout. Please try again.');
        if(typeof window.Razorpay!=='function')throw new Error('Secure checkout did not load. Check your connection and try again.');
        let paymentHandled=false;
        const checkout=new window.Razorpay({
          key:checkoutOrder.key_id,
          amount:checkoutOrder.amount,
          currency:checkoutOrder.currency,
          name:'21 Principles',
          description:'Tamil edition · '+order.quantity+' '+(order.quantity===1?'copy':'copies'),
          order_id:checkoutOrder.order_id,
          prefill:{name:order.name,email:order.email,contact:order.phone},
          notes:{order_reference:order.orderReference},
          theme:{color:'#8e2b2e'},
          handler:async response=>{
            paymentHandled=true;
            setSaveStatus('verifying_payment');
            try {
              const verifyResponse=await fetch('/api/verify-payment',{
                method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({...response,orderReference:order.orderReference})
              });
              const verification=await verifyResponse.json().catch(()=>({}));
              if(!verifyResponse.ok||verification.verified!==true)throw new Error(verification.error||'Payment could not be verified. Please contact the shop with your order reference.');
              setOrder({...order,paymentId:response.razorpay_payment_id});
              setSaveStatus('paid');
            } catch(error) {
              setPaymentMessage(error.message);
              setSaveStatus('verification_error');
            }
          },
          modal:{ondismiss:()=>{if(!paymentHandled)setSaveStatus('payment_cancelled');}}
        });
        checkout.on('payment.failed',event=>{
          paymentHandled=true;
          setPaymentMessage(event?.error?.description||'Payment failed. Please try another payment method.');
          setSaveStatus('payment_failed');
        });
        setSaveStatus('checkout_open');
        checkout.open();
      } catch(error) {
        setPaymentMessage(error.message||'Could not start checkout. Please try again.');
        setSaveStatus('payment_failed');
      }
    }
    async function reviewOrder(event) {
      event.preventDefault();
      const data=Object.fromEntries(new FormData(event.currentTarget));
      data.quantity=Number(data.quantity);
      setOrder(data);
      setOrderReady(true);
      await saveOrderDetails(data);
    }
    React.useEffect(()=>{
      let active=true;
      window.bookGetPrice?.().then(price=>{if(active)setCurrentPrice(price)}).catch(()=>{});
      return ()=>{active=false};
    },[]);
    function resetCheckout() {
      setCheckout(false);
      setOrderReady(false);
      setOrder(null);
      setSaveStatus('idle');
      setPaymentMessage('');
    }
    const money=paise=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100);
    const tamilBook=editions.find(book=>book.id==='tamil');
    const copies=Number(order?.quantity||quantity);
    const unitPaise=currentPrice?.pricePaise??null;
    const totalPaise=order?.totalPricePaise??(unitPaise?unitPaise*copies:null);
    const payStates=new Set(['starting_payment','checkout_open','verifying_payment','paid','payment_cancelled','payment_failed','verification_error']);
    const step=!checkout?'editions':!orderReady?'details':payStates.has(saveStatus)?'pay':'review';
    const statusText={
      saving:'Saving your delivery details…',
      saved:order?.orderReference?`Details saved · ${order.orderReference}`:'Details saved.',
      error:'We could not save the order. Please try again.',
      price_not_set:'The Tamil book price has not been set yet. Add it in the store dashboard, then try again.',
      starting_payment:'Opening secure checkout…',
      checkout_open:'Complete the payment in the Razorpay window.',
      verifying_payment:'Payment received. Confirming your order…',
      paid:order?.orderReference?`Payment confirmed · ${order.orderReference}`:'Payment confirmed.',
      payment_cancelled:'Checkout closed. Your details are saved, so you can pay when you are ready.',
      payment_failed:'The payment did not go through. Your order is still saved.',
      verification_error:'We could not confirm the payment yet. Keep your payment reference and contact the shop.',
      not_configured:'The shop is not connected yet. Nothing has been saved.',
      idle:''
    }[saveStatus]||'';
    function field(label,name,props={}) {
      return h('label',null,label,h('input',{name,defaultValue:order?.[name]||props.defaultValue||'',...props,defaultValue:props.defaultValue??order?.[name]??''}));
    }
    function summary() {
      return h('aside',{className:'checkout-summary'},
        h(Cover,{book:tamilBook,small:true}),
        h('div',null,
          h('p',{className:'edition-language'},'தமிழ் · Tamil'),
          h('h2',{className:'display',lang:'ta'},tamilBook.title),
          h('p',{className:'checkout-meta'},`${tamilBook.pages} pages · ${tamilBook.publisher}`),
          h('dl',null,
            h('div',null,h('dt',null,'Each copy'),h('dd',null,unitPaise?money(unitPaise):'Price not set')),
            h('div',null,h('dt',null,'Copies'),h('dd',null,String(copies))),
            h('div',{className:'checkout-total'},h('dt',null,'To pay'),h('dd',null,totalPaise?money(totalPaise):'—')))),
        h('p',{className:'checkout-trust'},'Delivery details stay with the shop. Razorpay handles the card, UPI, or netbanking payment.'));
    }
    function steps() {
      const items=[['details','Details'],['review','Review'],['pay','Payment']];
      return h('ol',{className:'checkout-steps','aria-label':'Checkout progress'},items.map(([id,label],index)=>h('li',{key:id,'aria-current':step===id?'step':undefined},h('span',null,String(index+1)),label)));
    }
    function editionCards() {
      return h('div',{className:'edition-grid'},editions.map(book=>h('article',{key:book.id,className:'edition-order-card'},
        h(Cover,{book,small:true}),
        h('div',null,
          h('p',{className:'edition-language'},book.language),
          h('h3',{className:'display',lang:book.lang},book.title),
          h('dl',{className:'edition-details'},
            h('div',null,h('dt',null,'Publisher'),h('dd',null,book.publisher)),
            h('div',null,h('dt',null,'Print length'),h('dd',null,`${book.pages} pages`)),
            h('div',null,h('dt',null,'ISBN'),h('dd',null,book.isbn))),
          book.id==='tamil'?h('p',{className:'edition-store-price'},unitPaise?money(unitPaise):'Price set at checkout'):null,
          book.id==='english'
            ? h('div',{className:'edition-buy-options','aria-label':'Buy the English edition'},
                h('a',{className:'edition-button',href:purchaseLinks.amazon,target:'_blank',rel:'noopener noreferrer'},'Buy on Amazon',h('span',{'aria-hidden':true},' ↗')),
                h('a',{className:'edition-button edition-button-secondary',href:purchaseLinks.inkscribe,target:'_blank',rel:'noopener noreferrer'},'Buy from Inkscribe',h('span',{'aria-hidden':true},' ↗')))
            : h('button',{type:'button',className:'edition-button',onClick:()=>onBuyPage?setCheckout(true):location.assign('/buy#tamil')},onBuyPage?'Order the Tamil edition':'Buy the Tamil edition',h('span',{'aria-hidden':true},' →')),
          h('button',{type:'button',className:'edition-text-button',onClick:()=>select(book.id,true)},'Preview this edition')))));
    }
    const detailsForm=h('form',{className:'tamil-order-form',onSubmit:reviewOrder},
      h('div',{className:'checkout-block'},
        h('h3',null,'Contact'),
        field('Full name','name',{autoComplete:'name',required:true,maxLength:100,placeholder:'Your name'}),
        h('div',{className:'tamil-order-fields'},
          field('Email','email',{type:'email',autoComplete:'email',required:true,maxLength:160,placeholder:'name@email.com'}),
          field('Phone','phone',{type:'tel',autoComplete:'tel',required:true,inputMode:'tel',pattern:'[+0-9() .-]{8,20}',title:'Enter a valid phone number',placeholder:'10-digit mobile'}))),
      h('div',{className:'checkout-block'},
        h('h3',null,'Delivery'),
        field('Address','address',{autoComplete:'address-line1',required:true,maxLength:180,placeholder:'House, street, area'}),
        field('Landmark (optional)','address2',{autoComplete:'address-line2',maxLength:180,placeholder:'Apartment, floor, or nearby place'}),
        h('div',{className:'tamil-order-fields'},
          field('City','city',{autoComplete:'address-level2',required:true,maxLength:100}),
          field('State','state',{autoComplete:'address-level1',required:true,maxLength:100})),
        h('div',{className:'tamil-order-fields'},
          field('PIN code','postalCode',{autoComplete:'postal-code',required:true,inputMode:'numeric',pattern:'[0-9A-Za-z -]{4,12}',maxLength:12}),
          field('Country','country',{autoComplete:'country-name',required:true,maxLength:80,defaultValue:order?.country||'India'}))),
      h('div',{className:'checkout-block checkout-copies'},
        h('div',null,h('h3',null,'Copies'),h('p',null,unitPaise?`${money(unitPaise)} each`:'The shop price appears here once it is set.')),
        h('div',{className:'qty','aria-label':'Number of copies'},
          h('button',{type:'button','aria-label':'Fewer copies',onClick:()=>setQuantity(value=>Math.max(1,value-1))},'−'),
          h('input',{name:'quantity','aria-label':'Number of copies',type:'number',min:1,max:20,required:true,value:quantity,onChange:event=>setQuantity(Math.min(20,Math.max(1,Number(event.target.value)||1)))}),
          h('button',{type:'button','aria-label':'More copies',onClick:()=>setQuantity(value=>Math.min(20,value+1))},'+')),
        field('Note for delivery (optional)','notes',{maxLength:300,placeholder:'Gate code, calling time, or anything else'})),
      h('p',{className:'tamil-order-privacy'},window.bookOrderSubmit?.isConfigured?'Next saves these details privately. You pay on the following step.':'The shop connection is not ready, so these details stay on this page.'),
      h('div',{className:'checkout-actions'},
        h('button',{type:'button',className:'edition-text-button',onClick:resetCheckout},'← All editions'),
        h('button',{className:'edition-button',type:'submit'},'Continue to payment',h('span',{'aria-hidden':true},' →'))));
    const paymentView=h('div',{className:'checkout-pay'},
      statusText?h('p',{className:`checkout-note ${saveStatus}`,role:'status','aria-live':'polite'},statusText):null,
      h('div',{className:'tamil-order-review'},
        h('div',null,h('p',{className:'checkout-kicker'},'Send to'),h('p',null,h('strong',null,order?.name),h('br'),order?.email,h('br'),order?.phone)),
        h('div',null,h('p',{className:'checkout-kicker'},'Address'),h('p',null,order?.address,order?.address2?h('br'):null,order?.address2||null,h('br'),`${order?.city}, ${order?.state} ${order?.postalCode}`,h('br'),order?.country)),
        order?.notes?h('div',null,h('p',{className:'checkout-kicker'},'Note'),h('p',null,order.notes)):null),
      h('div',{className:'pay-card'},
        h('p',{className:'checkout-kicker'},'Secure payment'),
        h('p',{className:'pay-amount'},totalPaise?money(totalPaise):'Amount pending'),
        h('p',null,saveStatus==='paid'?'This order is paid. We have your delivery details.':`Pay for ${copies} ${copies===1?'copy':'copies'} with card, UPI, or netbanking.`),
        paymentMessage?h('p',{className:'pay-error',role:'alert'},paymentMessage):null,
        h('button',{type:'button',className:'edition-button',disabled:!['saved','payment_cancelled','payment_failed','verification_error'].includes(saveStatus),onClick:startTamilPayment},
          saveStatus==='paid'?'Payment complete':saveStatus==='starting_payment'||saveStatus==='verifying_payment'?'Please wait…':'Pay with Razorpay')),
      saveStatus==='error'?h('button',{type:'button',className:'edition-button checkout-retry',onClick:()=>saveOrderDetails(order)},'Try saving again'):null,
      saveStatus==='price_not_set'?h('button',{type:'button',className:'edition-text-button',onClick:()=>saveOrderDetails(order)},'I’ve set the price — check again'):null,
      h('button',{type:'button',className:'edition-text-button',onClick:()=>{setOrderReady(false);setSaveStatus('idle');setPaymentMessage('');}},'← Edit delivery details'));
    return h('section',{id:'buy',className:`edition-purchase${onBuyPage?' buy-store':''}`,'aria-labelledby':'editions-buy-title'},
      h('div',{className:'edition-intro'},
        h('p',{className:'eyebrow'},checkout?'Tamil edition':'Choose your edition'),
        h(onBuyPage?'h1':'h2',{id:'editions-buy-title',className:'display'},checkout?(step==='details'?'Where should we send it?':'Review and pay'):'The same inspiration. Your language.'),
        h('p',{className:'edition-lead'},checkout?(step==='details'?'A few delivery details, then a secure payment.':'Check the address, then pay. You can still go back and edit.'):'The English edition is on Amazon and Inkscribe. The Tamil edition can be ordered here.')),
      checkout?h('div',{className:'checkout'},
        h('div',{className:'checkout-main'},steps(),step==='details'?detailsForm:paymentView),
        summary()):editionCards());
  }
  const {LaunchBanner, LaunchGallery} = createLaunchUI(React);
  return {Hero,Selector,PreviewHeading,Purchase,LaunchBanner,LaunchGallery};
}

export const previewSections = [
  {label:'Opening pages',title:'Meet the book and its author.',body:'A selected preview of the title, publication details and the author’s introduction.'},
  {label:'About the book',title:'The inspiration behind the principles.',body:'Discover the experiences and ideas that bring this collection of leadership lessons together.'},
  {label:'Begin the journey',title:'A path through the principles.',body:'Explore selected opening pages and the foundations of the book’s management lessons.'},
  {label:'Authenticity',title:'Find strength in your own identity.',body:'Selected pages on individuality, self-awareness and building a distinctive identity.'},
  {label:'Leadership & discipline',title:'Turn insight into everyday action.',body:'A glimpse of the practical lessons on how we work, lead and collaborate.'},
  {label:'Resilience & legacy',title:'Rise again. Leave something meaningful.',body:'Selected pages from the later chapters on resilience and purpose.'}
];
