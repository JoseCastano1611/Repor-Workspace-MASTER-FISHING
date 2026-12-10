import express from "express";
import session from "express-session";
import rutas from "./src/routes/rutas.js";

const app = express();
const PUERTO = 4000;

// ==========================================
// CONFIGURACIÓN DE EJS
// ==========================================

app.set("view engine", "ejs");

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// ==========================================
// SESIONES
// ==========================================

app.use(session({
    secret: "masterfishing_secreto",
    resave: false,
    saveUninitialized: true
}));

// ==========================================
// USUARIO DISPONIBLE EN TODAS LAS VISTAS
// ==========================================

app.use((req, res, next) => {

    res.locals.sesionUsuario = req.session.usuario || null;

    next();

});

// ==========================================
// RUTAS
// ==========================================

app.use("/", rutas);

// ==========================================
// SERVIDOR
// ==========================================

app.listen(PUERTO, () => {
    console.log(`MASTER FISHING funciona en http://localhost:${PUERTO}`);
});