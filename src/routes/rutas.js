import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../config/db.js";

const router = Router();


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
        "INSERT INTO usuarios VALUES (?, ?, ?, ?, ?, ?)",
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
        correo: usuario.correo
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
// EXPORTAR RUTAS
// ==========================================

export default router;