// Contraseñas de acceso (Puedes cambiarlas aquí cuando quieras)
const CREDENTIALS = {
    cajero: "caja123",  // Contraseña para la cajera
    admin: "1234"       // Contraseña para el administrador
};

let selectedRole = "cajero"; // Rol seleccionado por defecto al abrir la página

document.addEventListener("DOMContentLoaded", () => {
    // Lógica para cambiar el estilo visual de la tarjeta seleccionada (Cajero o Admin)
    const roleOptions = document.querySelectorAll('.role-option');
    const errorMsg = document.getElementById('errorMessage');
    
    roleOptions.forEach(option => {
        option.addEventListener('click', function() {
            // Remover la clase 'active' de todas las opciones
            roleOptions.forEach(opt => opt.classList.remove('active'));
            // Añadir la clase 'active' a la tarjeta clickeada
            this.classList.add('active');
            
            // Guardar el rol que acaba de seleccionar el usuario
            selectedRole = this.dataset.role;
            
            // Limpiar la caja de contraseña y mensaje de error al cambiar de usuario
            document.getElementById('passwordInput').value = "";
            errorMsg.textContent = "";
            errorMsg.classList.remove('show');
            document.getElementById('passwordInput').focus();
        });
    });

    // Lógica al enviar el formulario (Click en Iniciar Sesión)
    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault(); // Evitar que la página se recargue por defecto
        
        const passwordInput = document.getElementById('passwordInput').value;

        // Validar contraseña según el rol seleccionado
        if (passwordInput === CREDENTIALS[selectedRole]) {
            errorMsg.classList.remove('show');
            
            // Mostrar estado de carga visual en el botón
            const btn = document.querySelector('.btn-login');
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Entrando...';
            btn.style.opacity = '0.8';
            btn.style.pointerEvents = 'none';
            
            // Guardar en la sesión para proteger las rutas internas
            sessionStorage.setItem('loggedRole', selectedRole);

            // Redireccionar con un ligerísimo delay para una mejor experiencia visual
            setTimeout(() => {
                if (selectedRole === 'admin') {
                    window.location.href = './panel_admin/admin.html';
                } else if (selectedRole === 'cajero') {
                    window.location.href = './panel_cajero/cajero.html';
                }
            }, 600);

        } else {
            // Mostrar mensaje si la contraseña es incorrecta con animación
            errorMsg.textContent = "Contraseña incorrecta para " + (selectedRole === 'admin' ? 'Administrador' : 'Caja');
            errorMsg.classList.add('show');
            
            // Pequeña animación de sacudida (shake) en el input
            const inputGroup = document.querySelector('.input-group input');
            inputGroup.style.transform = 'translateX(-10px)';
            setTimeout(() => inputGroup.style.transform = 'translateX(10px)', 100);
            setTimeout(() => inputGroup.style.transform = 'translateX(-10px)', 200);
            setTimeout(() => inputGroup.style.transform = 'translateX(0)', 300);
        }
    });
});