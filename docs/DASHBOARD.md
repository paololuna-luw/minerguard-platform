# Consola

La consola es la sala de control. Cada 3 segundos pide `GET /api/dashboard` y pinta el turno de la empresa, o el de una mina si el filtro está puesto.

El filtro de mina es el mismo en Resumen, Mineros, Dispositivos, Nodos y Alertas. La consola recuerda la última sección y la última mina en la sesión del navegador.

## Secciones

En el escritorio el menú va en tres grupos. En el teléfono las mismas secciones van en una fila de chips.

| Grupo | Sección | Qué muestra |
|---|---|---|
| Turno | Resumen | Cifras, gráficos y prioridad de la mina elegida, o de todas |
| Turno | Mapa operativo | Plano de esa mina, personas y nodos |
| Turno | Mineros | Lista y ficha |
| Turno | Alertas | Gráficos, carriles y lista filtrable |
| Activos | Dispositivos | Wearables y sensores |
| Activos | Nodos | Gateways y enlace |
| Activos | Minas | Fichas de cada mina y sus zonas |
| Activos | Informe | Parte del turno, con exportación |
| Cuenta | Usuarios | Solo administrador |
| Cuenta | Perfil | Sesión y contraseña |

En escritorio, al pie del menú, «Del turno» resume minas, personal activo, nodos en línea, alertas vivas y críticas. Cada cifra abre su sección.

## Dos números que no son el mismo

«Críticas» cuenta alertas de severidad crítica que no están cerradas. El chip «Crítico» de una persona sale de su estado o de sus signos (emergencia, frecuencia fuera de rango o SpO2 bajo). Una persona puede verse crítica sin que exista una alerta, y al revés.

## Quién puede hacer qué

| Rol | Lectura | Escribe minas, personas y equipos | Alertas | Usuarios | Nombre de la empresa |
|---|---|---|---|---|---|
| admin | Toda la compañía | Sí | Atender y cerrar | Sí | Sí |
| editor | Según minas asignadas | Sí | Atender y cerrar | No | Sí |
| operator | Según minas asignadas | No | Atender y cerrar | No | No |
| viewer | Según minas asignadas | No | No | No | No |

El administrador ve todas las minas. Cualquier otro usuario sin minas asignadas también las ve todas. Con una o más minas en `UserMine`, solo ve esas.

El mapa usa un plano de la mina, no GPS. La posición es la zona o el nodo más cercano, como dice [OBJETIVO.md](OBJETIVO.md).
