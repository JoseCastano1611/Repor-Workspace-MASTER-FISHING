import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../config/db.js";

const router = Router();


// ==========================================
// PROTECCIÓN: SOLO ADMINISTRADORES
// ==========================================

function soloAdmin(req, res, next) {

    if (!req.session.usuario) {

        return res.redirect("/login");

    }

    if (req.session.usuario.rol !== "admin") {

        return res.status(403).send("Acceso denegado: solo administradores.");

    }

    next();

}


// ==========================================
// PÁGINA PRINCIPAL
// ==========================================

router.get("/", (req, res) => {

    res.render("index", {

        titulo: "MASTER FISHING",

        mensaje: "Tu aventura comienza aquí."

    });

});


// ==========================================
// PÁGINA DE PRODUCTOS
// ==========================================

router.get("/productos", async (req, res) => {

    const [productos] = await db.query("SELECT * FROM productos");

    const cantidadCarrito = (req.session.carrito || [])
        .reduce((suma, p) => suma + p.cantidad, 0);

    res.render("productos", { productos, cantidadCarrito });

});


// ==========================================
// PÁGINA NOSOTROS
// ==========================================

router.get("/nosotros", (req, res) => {

    res.render("nosotros");

});


// ==========================================
// PÁGINA DE CONTACTO
// ==========================================

router.get("/contacto", (req, res) => {

    res.render("contacto");

});


// ==========================================
// PÁGINA DE REGISTRO
// ==========================================

router.get("/registro", (req, res) => {

    res.render("registro");

});


// ==========================================
// REGISTRO DE USUARIO
// ==========================================

router.post("/registro", async (req, res) => {

    const {
        nombre,
        cedula,
        fechaNacimiento,
        correo,
        password,
        confirmarPassword
    } = req.body;

    if (password !== confirmarPassword) {

        return res.send("Las contraseñas no coinciden.");

    }

    const [existe] = await db.query(
        "SELECT id FROM usuarios WHERE correo = ?",
        [correo]
    );

    if (existe.length > 0) {

        return res.send("El correo electrónico ya está registrado.");

    }

    const [[{ siguiente }]] = await db.query(
        "SELECT COALESCE(MAX(id), 0) + 1 AS siguiente FROM usuarios"
    );

    const hash = await bcrypt.hash(password, 10);

    await db.query(
        `INSERT INTO usuarios
        (id, nombre, cedula, fecha_nacimiento, correo, password)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [siguiente, nombre, cedula, fechaNacimiento, correo, hash]
    );

    res.redirect("/login");

});


// ==========================================
// PÁGINA DE INICIO DE SESIÓN
// ==========================================

router.get("/login", (req, res) => {

    res.render("login", {
        mensaje: null,
        tipoMensaje: null
    });

});


// ==========================================
// INICIO DE SESIÓN
// ==========================================

router.post("/login", async (req, res) => {

    const { correo, password } = req.body;

    const [filas] = await db.query(
        "SELECT * FROM usuarios WHERE correo = ?",
        [correo]
    );

    const usuario = filas[0];

    if (!usuario) {

        return res.render("login", {

            mensaje: "El correo electrónico no está registrado.",

            tipoMensaje: "danger"

        });

    }

    const valido = await bcrypt.compare(password, usuario.password);

    if (!valido) {

        return res.render("login", {

            mensaje: "La contraseña es incorrecta.",

            tipoMensaje: "danger"

        });

    }

    req.session.usuario = {
        id: usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol
    };

    res.redirect("/inicio");

});


// ==========================================
// PÁGINA DE INICIO DEL USUARIO
// ==========================================

router.get("/inicio", (req, res) => {

    if (!req.session.usuario) {

        return res.redirect("/login");

    }

    res.render("inicio", { usuario: req.session.usuario });

});


// ==========================================
// CERRAR SESIÓN
// ==========================================

router.get("/logout", (req, res) => {

    req.session.destroy(() => res.redirect("/"));

});


// ==========================================
// CARRITO DE COMPRAS
// ==========================================

router.post("/carrito/agregar/:id", async (req, res) => {

    const id = Number(req.params.id);

    const [filas] = await db.query(
        "SELECT id, nombre, precio FROM productos WHERE id = ?",
        [id]
    );

    if (filas.length === 0) {

        return res.redirect("/productos");

    }

    req.session.carrito = req.session.carrito || [];

    const item = req.session.carrito.find(p => p.id === id);

    if (item) {

        item.cantidad++;

    } else {

        req.session.carrito.push({ ...filas[0], cantidad: 1 });

    }

    const cantidad = req.session.carrito
        .reduce((suma, p) => suma + p.cantidad, 0);

    if (req.headers.accept?.includes("application/json")) {

        return res.json({ cantidad });

    }

    res.redirect("/carrito");

});


router.get("/carrito", (req, res) => {

    const carrito = req.session.carrito || [];

    const total = carrito.reduce(
        (suma, p) => suma + p.precio * p.cantidad, 0
    );

    res.render("carrito", { carrito, total });

});


// ==========================================
// AUMENTAR Y DISMINUIR CANTIDAD
// ==========================================

router.post("/carrito/sumar/:id", (req, res) => {

    const id = Number(req.params.id);

    const item = (req.session.carrito || []).find(p => p.id === id);

    if (item) {

        item.cantidad++;

    }

    res.redirect("/carrito");

});


router.post("/carrito/restar/:id", (req, res) => {

    const id = Number(req.params.id);

    const item = (req.session.carrito || []).find(p => p.id === id);

    if (item && item.cantidad > 1) {

        item.cantidad--;

    }

    res.redirect("/carrito");

});


// ==========================================
// QUITAR Y VACIAR CARRITO
// ==========================================

router.post("/carrito/eliminar/:id", (req, res) => {

    const id = Number(req.params.id);

    req.session.carrito = (req.session.carrito || []).filter(p => p.id !== id);

    res.redirect("/carrito");

});


router.post("/carrito/vaciar", (req, res) => {

    req.session.carrito = [];

    res.redirect("/carrito");

});


// ==========================================
// ADMINISTRACIÓN: PANEL DE PRODUCTOS
// ==========================================

router.get("/admin", soloAdmin, async (req, res) => {

    const [productos] = await db.query(
        "SELECT * FROM productos ORDER BY id"
    );

    res.render("admin", { productos });

});


// ==========================================
// ADMINISTRACIÓN: NUEVO PRODUCTO
// ==========================================

router.get("/admin/productos/nuevo", soloAdmin, (req, res) => {

    res.render("admin-producto", { producto: null });

});


router.post("/admin/productos/nuevo", soloAdmin, async (req, res) => {

    const { nombre, categoria, precio, descripcion } = req.body;

    const [[{ siguiente }]] = await db.query(
        "SELECT COALESCE(MAX(id), 0) + 1 AS siguiente FROM productos"
    );

    await db.query(
        `INSERT INTO productos
        (id, nombre, categoria, precio, descripcion)
        VALUES (?, ?, ?, ?, ?)`,
        [siguiente, nombre, categoria, Number(precio), descripcion]
    );

    res.redirect("/admin");

});


// ==========================================
// ADMINISTRACIÓN: EDITAR PRODUCTO
// ==========================================

router.get("/admin/productos/editar/:id", soloAdmin, async (req, res) => {

    const [filas] = await db.query(
        "SELECT * FROM productos WHERE id = ?",
        [Number(req.params.id)]
    );

    if (filas.length === 0) {

        return res.redirect("/admin");

    }

    res.render("admin-producto", { producto: filas[0] });

});


router.post("/admin/productos/editar/:id", soloAdmin, async (req, res) => {

    const { nombre, categoria, precio, descripcion } = req.body;

    await db.query(
        `UPDATE productos
        SET nombre = ?, categoria = ?, precio = ?, descripcion = ?
        WHERE id = ?`,
        [nombre, categoria, Number(precio), descripcion, Number(req.params.id)]
    );

    res.redirect("/admin");

});


// ==========================================
// ADMINISTRACIÓN: ELIMINAR PRODUCTO
// ==========================================

router.post("/admin/productos/eliminar/:id", soloAdmin, async (req, res) => {

    await db.query(
        "DELETE FROM productos WHERE id = ?",
        [Number(req.params.id)]
    );

    res.redirect("/admin");

});


// ==========================================
// ADMINISTRACIÓN: LISTA DE USUARIOS
// ==========================================

router.get("/admin/usuarios", soloAdmin, async (req, res) => {

    const [usuarios] = await db.query(
        `SELECT id, nombre, cedula, fecha_nacimiento, correo, rol
        FROM usuarios ORDER BY id`
    );

    res.render("admin-usuarios", { usuarios });

});


// ==========================================
// EXPORTAR RUTAS
// ==========================================

export default router;