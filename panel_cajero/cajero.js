if (sessionStorage.getItem('loggedRole') !== 'cajero' && sessionStorage.getItem('loggedRole') !== 'admin') {
    window.location.href = '../index.html';
}

const API_URL = "https://script.google.com/macros/s/AKfycbzEWadNGyMnFZu_DZLAeRqn395nOcR-24DsEZxlXYmdlZpFhCG2BPY1U5JBgp64SLiFWw/exec";

let allProducts = [];
let allInsumos = [];
let posCart = [];
let currentProductToCustomize = null;

document.addEventListener('DOMContentLoaded', () => {
    fetchPosProducts();
    setupPosListeners();
});

function setupPosListeners() {
    // Categorías
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderPosMenu(e.target.dataset.cat);
            document.getElementById('searchPosInput').value = "";
        });
    });

    // Control móvil
    document.querySelector('.cart-title').addEventListener('click', () => {
        if (window.innerWidth <= 992) document.querySelector('.pos-cart-section').classList.toggle('mobile-open');
    });

    // Buscador interactivo con tecla Escape para limpiar
    const searchInput = document.getElementById('searchPosInput');
    searchInput.addEventListener('input', (e) => {
        document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
        const term = e.target.value.toLowerCase();
        const filtered = allProducts.filter(p => p.nombre.toLowerCase().includes(term));
        renderPosGrid(filtered);
    });
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            searchInput.value = "";
            renderPosMenu('Todos');
            document.querySelector('.cat-btn[data-cat="Todos"]').classList.add('active');
            searchInput.blur();
        }
    });

    document.getElementById('btnCobrar').addEventListener('click', processPosSale);
    
    // Modales - Apertura
    document.getElementById('btnOpenHistory').addEventListener('click', openHistoryModal);
    document.getElementById('btnOpenInventory').addEventListener('click', openInventoryModal);
    
    // Modales - Cierre manual
    document.getElementById('btnCloseHistory').addEventListener('click', closeHistoryModal);
    document.getElementById('btnCloseInventory').addEventListener('click', closeInventoryModal);
    document.getElementById('closeCustomModal').addEventListener('click', closeCustomModal);
    
    // Modales - Cierre al hacer clic fuera
    document.getElementById('historyModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'historyModalOverlay') closeHistoryModal(); });
    document.getElementById('inventoryModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'inventoryModalOverlay') closeInventoryModal(); });
    document.getElementById('posCustomModalOverlay').addEventListener('click', closeCustomModal);

    // Personalización
    document.getElementById('confirmCustomBtn').addEventListener('click', confirmCustomProduct);

    // NUEVO: Interacción de Teclado Global
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCustomModal();
            closeHistoryModal();
            closeInventoryModal();
        }
    });

    // NUEVO: Agregar insumo al presionar Enter
    document.getElementById('newInsumoInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addInsumoFromPos();
        }
    });
}

// --- PRODUCTOS Y CARRITO ---
async function fetchPosProducts() {
    showLoader();
    try {
        const res = await fetch(`${API_URL}?action=getProducts`);
        allProducts = await res.json();
        renderPosMenu('Todos');
    } catch (error) { showToast('Error al cargar productos del catálogo', 'error'); }
    hideLoader();
}

function renderPosMenu(category) {
    const filtered = category === 'Todos' ? allProducts : allProducts.filter(p => p.categoria === category);
    renderPosGrid(filtered);
}

function renderPosGrid(products) {
    const container = document.getElementById('posMenuContainer');
    container.innerHTML = "";
    if (products.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#b2bec3; margin-top:40px;">No hay productos disponibles.</p>`;
        return;
    }
    products.forEach(p => {
        const isAgotado = p.estado === 'Agotado';
        const cardClass = isAgotado ? 'pos-card agotado' : 'pos-card';
        const imgTag = p.imagen ? `<img src="${p.imagen}" class="pos-card-img" alt="${p.nombre}">` : `<div class="pos-card-img" style="display:flex; align-items:center; justify-content:center; color:#ccc;"><i class="fas fa-image"></i></div>`;
        const agotadoText = isAgotado ? `<small style="color:#d63031; font-weight:bold;">Agotado</small>` : `<span class="price">$${parseFloat(p.precio).toFixed(2)}</span>`;
        container.innerHTML += `
            <div class="${cardClass}" onclick="openCustomPosModal('${p.id}', '${p.nombre}', ${p.precio}, ${isAgotado}, '${p.categoria}')">
                <div>${imgTag}<h4>${p.nombre}</h4></div><div>${agotadoText}</div>
            </div>`;
    });
}

function openCustomPosModal(id, name, price, isAgotado, category) {
    if (isAgotado) return;
    if (category === 'Salsas' || category === 'Toppings') { addToPosCart(id, name, price, "", ""); return; }
    currentProductToCustomize = { id, name, price: parseFloat(price) };
    document.getElementById('modalProductName').textContent = name;
    document.querySelectorAll('#posCustomModal input[type="checkbox"]').forEach(cb => cb.checked = false);
    document.getElementById('posCustomModalOverlay').classList.add('active');
    document.getElementById('posCustomModal').classList.add('active');
}

function closeCustomModal() {
    document.getElementById('posCustomModalOverlay').classList.remove('active');
    document.getElementById('posCustomModal').classList.remove('active');
}

function confirmCustomProduct() {
    if (!currentProductToCustomize) return;
    const selectedSalsas = Array.from(document.querySelectorAll('input[name="pos_salsa"]:checked')).map(cb => cb.value);
    const selectedToppings = Array.from(document.querySelectorAll('input[name="pos_topping"]:checked')).map(cb => cb.value);
    addToPosCart(currentProductToCustomize.id, currentProductToCustomize.name, currentProductToCustomize.price, selectedSalsas.join(', '), selectedToppings.join(', '));
    closeCustomModal();
}

function addToPosCart(id, name, price, salsas, toppings) {
    const cartKey = `${id}-${salsas}-${toppings}`;
    const existing = posCart.find(item => item.cartKey === cartKey);
    if (existing) existing.qty++;
    else posCart.push({ cartKey, id, name, price: parseFloat(price), qty: 1, salsas, toppings });
    renderPosCart();
}

function updatePosQty(cartKey, delta) {
    const item = posCart.find(i => i.cartKey === cartKey);
    if (item) {
        item.qty += delta;
        if (item.qty <= 0) posCart = posCart.filter(i => i.cartKey !== cartKey);
        renderPosCart();
    }
}

function renderPosCart() {
    const container = document.getElementById('posCartItems');
    let total = 0, count = 0;
    if (posCart.length === 0) {
        container.innerHTML = `<div class="empty-pos-cart"><i class="fas fa-shopping-cart"></i><p>No hay productos en el ticket</p></div>`;
        document.getElementById('posCartTotal').textContent = "0.00";
        document.getElementById('posItemCount').textContent = "0 items";
        return;
    }
    container.innerHTML = "";
    posCart.forEach(item => {
        total += item.price * item.qty; count += item.qty;
        let customText = "";
        if (item.salsas || item.toppings) {
            let sText = item.salsas ? `Salsas: ${item.salsas}` : "";
            let tText = item.toppings ? `Toppings: ${item.toppings}` : "";
            let separator = (sText && tText) ? " | " : "";
            customText = `<span class="pos-item-custom-text">${sText}${separator}${tText}</span>`;
        }
        container.innerHTML += `
            <div class="pos-cart-item">
                <div class="pos-item-info"><h5>${item.name}</h5><span>$${item.price.toFixed(2)} x ${item.qty}</span>${customText}</div>
                <div class="pos-item-actions"><button onclick="updatePosQty('${item.cartKey}', -1)">-</button><strong>${item.qty}</strong><button onclick="updatePosQty('${item.cartKey}', 1)">+</button></div>
            </div>`;
    });
    document.getElementById('posCartTotal').textContent = total.toFixed(2);
    document.getElementById('posItemCount').textContent = `${count} items`;
}

async function processPosSale() {
    if (posCart.length === 0) return showToast('El ticket está vacío', 'error');
    const paymentMethod = document.getElementById('paymentMethod').value;
    let total = 0, detailsSummary = "";
    posCart.forEach(item => {
        total += (item.price * item.qty);
        let customInfo = (item.salsas || item.toppings) ? ` (Salsas: ${item.salsas || 'No'} | Toppings: ${item.toppings || 'No'})` : "";
        detailsSummary += `${item.qty}x ${item.name}${customInfo}, `;
    });
    detailsSummary = detailsSummary.slice(0, -2); 
    showLoader();
    try {
        const payload = { action: "addFinance", tipo: "Ingreso", monto: total, detalle: `Venta Local (${paymentMethod}): ${detailsSummary}` };
        const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
        const result = await res.json();
        if (result.status === "success") {
            showToast(`¡Venta registrada con éxito por $${total.toFixed(2)}!`, 'success');
            posCart = []; renderPosCart();
        } else showToast('Error al registrar la venta', 'error');
    } catch (err) { showToast('Error de conexión con el servidor', 'error'); }
    hideLoader();
}

// --- HISTORIAL ---
async function openHistoryModal() { 
    document.getElementById('historyModalOverlay').classList.add('active'); 
    await fetchSalesHistory(); 
}

function closeHistoryModal() { 
    document.getElementById('historyModalOverlay').classList.remove('active'); 
}

async function fetchSalesHistory() {
    const tbody = document.getElementById('tbHistorySales');
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#b2bec3; padding:30px;">Cargando historial...</td></tr>`;
    try {
        const res = await fetch(`${API_URL}?action=getFinances`);
        const data = await res.json();
        const sales = data.filter(row => row.tipo === 'Ingreso');
        if (sales.length === 0) return tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#b2bec3; padding:30px;">No hay ventas registradas aún.</td></tr>`;
        tbody.innerHTML = "";
        sales.reverse().forEach(row => {
            tbody.innerHTML += `<tr>
                <td style="white-space:nowrap; color:#888; font-size:0.85rem;">${row.fecha || 'N/A'}</td>
                <td style="line-height:1.4;">${row.detalle}</td>
                <td style="font-weight:bold; color:var(--primary-dark);">$${parseFloat(row.monto).toFixed(2)}</td>
                <td><button class="btn-delete-sale" onclick="deleteSale('${row.id}')" title="Cancelar Venta"><i class="fas fa-ban"></i></button></td>
            </tr>`;
        });
    } catch (err) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#e74c3c; padding:30px;">Error al cargar el historial.</td></tr>`; }
}

async function deleteSale(financeId) {
    if(!confirm("¿Estás seguro de cancelar esta venta? Desaparecerá de tu historial pero quedará registrada como cancelación en el sistema.")) return;
    showLoader();
    try {
        const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action: "cancelFinance", id: financeId }) });
        const result = await res.json();
        if (result.status === "success") { showToast('Venta cancelada correctamente', 'success'); await fetchSalesHistory(); }
        else showToast('Error al cancelar la venta', 'error');
    } catch (err) { showToast('Error de conexión', 'error'); }
    hideLoader();
}

// --- INVENTARIO DE INSUMOS (MATERIA PRIMA) ---
async function openInventoryModal() {
    document.getElementById('inventoryModalOverlay').classList.add('active');
    document.getElementById('tbInventoryList').innerHTML = `<tr><td colspan="3" style="text-align:center; padding:20px;">Cargando insumos...</td></tr>`;
    
    // Auto-enfocar el input para mayor agilidad al abrir el modal
    setTimeout(() => {
        document.getElementById('newInsumoInput').focus();
    }, 100);

    await fetchInsumos();
}

function closeInventoryModal() { 
    document.getElementById('inventoryModalOverlay').classList.remove('active'); 
}

async function fetchInsumos() {
    try {
        const res = await fetch(`${API_URL}?action=getInsumos`);
        allInsumos = await res.json();
        renderInsumosList();
    } catch (error) {
        showToast('Error al cargar insumos', 'error');
    }
}

function renderInsumosList() {
    const tbody = document.getElementById('tbInventoryList');
    tbody.innerHTML = "";
    
    // Ordenar: Agotados primero, luego Por agotarse, luego Suficiente
    const orderMap = { "Agotado": 1, "Por agotarse": 2, "Suficiente": 3 };
    const sorted = [...allInsumos].sort((a, b) => orderMap[a.estado] - orderMap[b.estado]);

    if (sorted.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:#b2bec3; padding:20px;">No se ha reportado ninguna materia prima.</td></tr>`;
        return;
    }

    sorted.forEach(p => {
        tbody.innerHTML += `
            <tr>
                <td style="font-weight: 600; color: var(--text-dark); vertical-align: middle;">${p.nombre}</td>
                <td>
                    <div class="status-segmented-control">
                        <button class="seg-btn ${p.estado === 'Suficiente' ? 'active-suficiente' : ''}" onclick="updateInsumoStatus('${p.id}', 'Suficiente')" title="Suficiente">✅</button>
                        <button class="seg-btn ${p.estado === 'Por agotarse' ? 'active-warning' : ''}" onclick="updateInsumoStatus('${p.id}', 'Por agotarse')" title="Por agotarse">⚠️</button>
                        <button class="seg-btn ${p.estado === 'Agotado' ? 'active-agotado' : ''}" onclick="updateInsumoStatus('${p.id}', 'Agotado')" title="Agotado">❌</button>
                    </div>
                </td>
                <td style="text-align:center;">
                    <button class="btn-delete-sale" style="width:28px; height:28px;" onclick="deleteInsumo('${p.id}')" title="Borrar Insumo"><i class="fas fa-trash"></i></button>
                </td>
            </tr>`;
    });
}

async function addInsumoFromPos() {
    const nameInput = document.getElementById('newInsumoInput');
    const name = nameInput.value.trim();
    if (!name) return showToast('Escribe el nombre del insumo', 'error');

    showLoader();
    try {
        const payload = { action: "addInsumo", nombre: name, estado: "Agotado" }; 
        await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
        nameInput.value = "";
        showToast('Insumo agregado a la lista', 'success');
        await fetchInsumos();
        
        // Mantener el cursor en el input por si quiere agregar varios rápidamente
        nameInput.focus();
    } catch (err) { showToast('Error al agregar insumo', 'error'); }
    hideLoader();
}

async function updateInsumoStatus(id, newStatus) {
    showLoader();
    try {
        const payload = { action: "updateInsumo", id: id, estado: newStatus };
        await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
        showToast('Estado actualizado', 'success');
        await fetchInsumos(); 
    } catch (err) { showToast('Error al actualizar', 'error'); }
    hideLoader();
}

async function deleteInsumo(id) {
    if(!confirm("¿Borrar este insumo de la lista?")) return;
    showLoader();
    try {
        await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action: "deleteInsumo", id: id }) });
        showToast('Insumo borrado', 'success');
        await fetchInsumos();
    } catch (err) { showToast('Error al borrar', 'error'); }
    hideLoader();
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.style.borderLeftColor = type === 'success' ? '#27ae60' : '#c13a30';
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${message}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3500);
}

function showLoader() { document.getElementById('loader').style.display = 'flex'; }
function hideLoader() { document.getElementById('loader').style.display = 'none'; }