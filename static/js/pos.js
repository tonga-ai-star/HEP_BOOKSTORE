'use strict';
(async()=>{
const select=document.querySelector('#book-select'),isbnInput=document.querySelector('#isbn-input');
if(!select||!isbnInput)return;
const normalizeCode = code =>
    String(code || '')
        .replace(/[\s-]/g, '')
        .toUpperCase();

const data = [...select.options]
    .filter(x => x.value)
    .map(x => ({
        id: x.value,
        isbn: x.dataset.isbn,
        barcode2: x.dataset.barcode2,
        stock: Number(x.dataset.stock),
        price: Number(x.dataset.price),
        title: x.textContent.split(' · ')[0]
    }));
const cart=new Map();const cartBox=document.querySelector('#pos-cart');const totalBox=document.querySelector('#pos-total');
const money=v=>Math.round(v).toLocaleString('vi-VN')+' ₫';
const msgBox=document.querySelector('#pos-msg');
/* Thông báo nội tuyến ngay trên nút tạo hóa đơn, thay cho hộp thoại trình duyệt. */
function showMsg(text){if(!msgBox){window.hepToast?.(text);return;}msgBox.textContent=text;msgBox.hidden=false;}
function clearMsg(){if(msgBox){msgBox.hidden=true;msgBox.textContent='';}}
function render(){cartBox.replaceChildren();let total=0;
for(const [id,qty] of cart){const book=data.find(x=>x.id===id);if(!book)continue;total+=book.price*qty;
const row=document.createElement('div');row.className='pos-line';const name=document.createElement('span');name.textContent=book.title;
const input=document.createElement('input');input.type='number';input.min='1';input.max=String(book.stock);input.name='quantity';input.value=String(qty);input.required=true;input.addEventListener('change',()=>{const v=+input.value;if(!Number.isInteger(v)||v<1||v>book.stock){showMsg(`Số lượng phải từ 1 đến ${book.stock}. Còn ${book.stock} cuốn trong kho.`);input.value=qty;return;}clearMsg();cart.set(id,v);render();});
const hidden=document.createElement('input');hidden.type='hidden';hidden.name='book';hidden.value=book.id;
const price=document.createElement('strong');price.textContent=money(book.price*qty);const remove=document.createElement('button');remove.type='button';remove.className='btn btn-ghost btn-sm btn-icon';remove.setAttribute('aria-label','Bỏ '+book.title+' khỏi giỏ');remove.innerHTML='<i class="ph ph-x" aria-hidden="true"></i>';remove.addEventListener('click',()=>{cart.delete(id);render();});row.append(name,input,price,remove,hidden);cartBox.append(row);
}totalBox.textContent=money(total);}
function addBook(book){if(!book)return showMsg('Chưa chọn sách hoặc ISBN chưa có trong kho. Chọn sách trong danh sách rồi bấm thêm.');if(book.stock<=0)return showMsg(`${book.title} đã hết hàng. Chọn sách khác.`);const next=(cart.get(book.id)||0)+1;if(next>book.stock)return showMsg(`Số lượng vượt tồn kho. Còn ${book.stock} cuốn.`);clearMsg();cart.set(book.id,next);render();}
document.querySelector('#pos-add')?.addEventListener('click',()=>addBook(data.find(x=>x.id===select.value)));
document.querySelectorAll('[data-choose-book]').forEach(btn=>btn.addEventListener('click',()=>addBook(data.find(x=>x.id===btn.dataset.chooseBook))));
/* Thiếu tick tiền mặt: lần gửi 1 cảnh báo nội tuyến và đổi nút, lần gửi 2 mới tạo đơn. Thay cho hộp xác nhận trình duyệt. */
const payment=document.querySelector('#pos-payment'),tick=document.querySelector('#cash-confirm'),submitBtn=document.querySelector('[data-pos-submit]');
const submitLabel=submitBtn?submitBtn.textContent:'';let unpaidArmed=false;
function disarmUnpaid(){unpaidArmed=false;if(submitBtn)submitBtn.textContent=submitLabel;}
payment?.addEventListener('change',()=>{disarmUnpaid();clearMsg();});tick?.addEventListener('change',()=>{disarmUnpaid();clearMsg();});
document.querySelector('#pos-form').addEventListener('submit',e=>{if(!cart.size){e.preventDefault();showMsg('Giỏ POS đang trống. Thêm ít nhất một cuốn sách trước khi tạo hóa đơn.');return;}if(payment.value==='cash'&&!tick.checked&&!unpaidArmed){e.preventDefault();unpaidArmed=true;showMsg('Chưa tích ô đã nhận đủ tiền mặt. Đơn sẽ ở trạng thái chưa thanh toán. Tích ô nếu đã thu, hoặc bấm lại để vẫn tạo.');if(submitBtn)submitBtn.textContent='Vẫn tạo đơn chưa thu';}});

let stream = null;
let timer = null;
let detector = null;
let tmModel = null;
let running = false;
let recognizing = false;
let reader = null;

const video = document.querySelector('#scan-video');
const status = document.querySelector('#camera-status');

// Dừng camera và giải phóng tài nguyên
async function stop() {
    running = false;
    recognizing = false;

    if (timer) {
        clearTimeout(timer);
        timer = null;
    }

    if (reader) {
        try {
            reader.reset();
        } catch (e) {}
        reader = null;
    }

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    if (video.srcObject) {
        video.srcObject = null;
    }

    status.textContent = 'Camera đã tắt';
}

// Mở camera
async function startCam() {
    if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ camera. Hãy sử dụng localhost hoặc HTTPS.');
    }

    await stop();

    stream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: { ideal: 'environment' }
        },
        audio: false
    });

    video.srcObject = stream;
    await video.play();

    running = true;
    return true;
}

// Tìm sản phẩm theo ISBN hoặc barcode2
function findScannedBook(code) {
    const normalized = normalizeCode(code);

    return data.find(book =>
        normalizeCode(book.isbn) === normalized ||
        normalizeCode(book.barcode2) === normalized
    );
}

// Nhận diện và tự động thêm vào giỏ
function onISBN(code, mode) {
    const rawCode = String(code || '').trim();
    const found = findScannedBook(rawCode);

    isbnInput.value = rawCode;

    if (!found) {
        status.textContent =
            `Đã quét ${rawCode} nhưng không tìm thấy sản phẩm trong kho.`;
        return false;
    }

    select.value = found.id;

    status.textContent =
        `${mode}: ${found.title} · ${rawCode}`;

    // Tự động thêm sản phẩm vào giỏ POS
    addBook(found);

    return true;
}

// Tải ZXing khi trình duyệt không hỗ trợ BarcodeDetector
function ensureZXing() {
    if (window.ZXing?.BrowserMultiFormatReader) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const script = document.createElement('script');

        script.src =
            'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';

        script.onload = () => {
            if (window.ZXing?.BrowserMultiFormatReader) {
                resolve();
            } else {
                reject(new Error('Không tải được ZXing.'));
            }
        };

        script.onerror = () =>
            reject(new Error('Không tải được thư viện ZXing.'));

        document.head.appendChild(script);
    });
}

// Quét bằng BarcodeDetector có sẵn trên trình duyệt
async function startNativeScanner() {
    if (!('BarcodeDetector' in window)) {
        return false;
    }

    try {
        const preferred = [
            'ean_13',
            'ean_8',
            'upc_a',
            'upc_e',
            'code_128',
            'code_39'
        ];

        const supported =
            typeof BarcodeDetector.getSupportedFormats === 'function'
                ? await BarcodeDetector.getSupportedFormats()
                : preferred;

        const formats = preferred.filter(f => supported.includes(f));

        if (!formats.length) return false;

        detector = new BarcodeDetector({ formats });

        await startCam();

        status.textContent =
            'Đưa barcode sản phẩm vào trước camera...';

        async function scanLoop() {
            if (!running) return;

            try {
                if (video.readyState >= 2) {
                    const codes = await detector.detect(video);

                    if (codes.length) {
                        const code = codes[0].rawValue;

                        if (code) {
                            const added = onISBN(code, 'Barcode');

                            if (added) {
                                await stop();
                                status.textContent =
                                    'Quét thành công · Đã tự động thêm vào giỏ POS';
                                return;
                            }
                        }
                    }
                }
            } catch (e) {
                // Bỏ qua lỗi đọc từng khung hình
            }

            if (running) {
                timer = setTimeout(scanLoop, 200);
            }
        }

        scanLoop();
        return true;

    } catch (e) {
        await stop();
        return false;
    }
}

// Quét dự phòng bằng thư viện ZXing
async function startZXingScanner() {
    status.textContent = 'Đang tải bộ nhận diện barcode...';

    await ensureZXing();

    reader = new window.ZXing.BrowserMultiFormatReader();

    status.textContent =
        'Đưa mã vạch vào camera để nhận diện...';

    await reader.decodeFromVideoDevice(
        null,
        video,
        (result) => {
            if (!running || !result) return;

            const code = result.getText();

            const added = onISBN(code, 'ZXing');

            if (added) {
                stop().then(() => {
                    status.textContent =
                        'Quét thành công · Đã tự động thêm vào giỏ POS';
                });
            }
        }
    );
}

// Nút bật camera POS
document.querySelector('#start-scan')
    ?.addEventListener('click', async () => {
        if (running) return;

        try {
            running = true;

            const nativeStarted = await startNativeScanner();

            if (!nativeStarted) {
                if (!running) return;

                // Giải phóng camera trước khi chuyển sang ZXing
                await stop();

                running = true;
                await startZXingScanner();
            }

        } catch (err) {
            await stop();

            status.textContent =
                'Không thể quét barcode: ' + err.message;
        }
    });

// Nút tắt camera
document.querySelector('#stop-scan')
    ?.addEventListener('click', () => stop());


// Optional Teachable Machine: model class labels MUST be ISBN/SKU, never product name guess.
const aiBtn=document.querySelector('#start-ai');aiBtn?.addEventListener('click',async()=>{try{if(!(await startCam()))return;const url=document.querySelector('.ai-box')?.dataset.tmUrl||'';if(!url||!window.tmImage){status.textContent='Thiếu mô hình AI hoặc thư viện Teachable Machine.';return;}tmModel=await tmImage.load(url.replace(/\/?$/,'/')+'model.json',url.replace(/\/?$/,'/')+'metadata.json');recognizing=true;status.textContent='Nhìn bìa sách và giữ ổn định...';let last='',streak=0;async function predict(){if(!running||!recognizing)return;const pred=await tmModel.predict(video);const top=[...pred].sort((a,b)=>b.probability-a.probability)[0];if(top&&top.probability>=.88&&top.className.toLowerCase()!=='background'){if(top.className===last)streak++;else{last=top.className;streak=1;}if(streak>=3){onISBN(top.className,'AI');recognizing=false;return;}}else streak=0;timer=setTimeout(predict,350);}predict();}catch(err){status.textContent='Mô hình AI chưa sẵn sàng: '+err.message;await stop();}});
window.addEventListener('pagehide',()=>stop());
})();
