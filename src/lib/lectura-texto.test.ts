import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { certificadoRegistroProducto, liquidacionVenta, otroSeguroPorTexto, pistaNombreArchivo, textoDigitalSuficiente, tipoPorEncabezado, tituloFacturaDudoso } from "./lectura-texto";
import { costoEstimadoIa, modeloCatalogo, presupuestoBajo, topeAlcanzado } from "./ia-consumo";

describe("texto digital antes que imagen", () => {
  it("un escaneado o una página sin texto se lee como imagen", () => {
    assert.equal(textoDigitalSuficiente(["x".repeat(500), ""]), false);
    assert.equal(textoDigitalSuficiente([]), false);
    assert.equal(textoDigitalSuficiente(["COMMERCIAL INVOICE No. 2026-000123 Total USD 41,000.00 ".repeat(3)]), true);
  });
  it("un formulario con solo etiquetas (sin cifras) se lee como imagen", () => {
    assert.equal(textoDigitalSuficiente(["Exporter | Bill of Lading No | Pages\nBuyer's Reference\nConsignee\nPort of Loading | ETD\nDescription of Goods"]), false);
  });
});

describe("tipo por encabezado", () => {
  it("reconoce un título único", () => {
    assert.equal(tipoPorEncabezado("--- Página 1 ---\nACME LTD\nCOMMERCIAL INVOICE\nNo. 123"), "Factura comercial");
    assert.equal(tipoPorEncabezado("PACKING LIST\nInvoice ref 123"), "Lista de empaque");
  });
  it("ante dos títulos o documentos de pago deja decidir al modelo", () => {
    assert.equal(tipoPorEncabezado("COMMERCIAL INVOICE\nPACKING LIST"), null);
    assert.equal(tipoPorEncabezado("COMPROBANTE DE PAGO\nDGA"), null);
    assert.equal(tipoPorEncabezado("STATEMENT OF ACCOUNT\nBILL OF LADING 123"), null);
  });
  it("una etiqueta «Bill of Lading No» dentro de una factura no la convierte en BL", () => {
    assert.equal(tipoPorEncabezado("Exporter | Bill of Lading No | Pages\nExport Invoice No & Date"), null);
    assert.equal(tipoPorEncabezado("Farmel B.V.\nCERTIFICAAT VAN OORSPRONG\nCERTIFICATE OF ORIGIN\nCERTIFICADO DE ORIGEN"), "Certificado de origen");
    assert.equal(tipoPorEncabezado("MSC\nBILL OF LADING NON-NEGOTIABLE\nShipper"), "Bill of Lading");
    assert.equal(tipoPorEncabezado("DIRECCION GENERAL DE ADUANAS\nSolicitud de Tratamiento Arancelario Preferencial bajo TLC\nRecepción de Prueba de Origen\nNúmero 10150-IC13-2610-000949"), "Certificado de Origen DGA");
    assert.equal(tipoPorEncabezado("MINISTERIO DE AGRICULTURA\nA U T O R I Z A C I O N\n1) Certificado de no objeción\n2) Factura Comercial."), null);
  });
});

describe("menos archivos en «Otros» (decisiones del 13/12/2026)", () => {
  it("la póliza de seguro se reconoce por su título, también la certificación de una aseguradora", () => {
    assert.equal(tipoPorEncabezado("ORIGINAL\nInsurance Policy\nCargo Insurance Policy T0100092642-3 | (to be mentioned in all cases)"), "Póliza de seguro");
    assert.equal(tipoPorEncabezado("AON\nCERTIFICATE OF INSURANCE\nNo. 1"), "Póliza de seguro");
    assert.equal(tipoPorEncabezado("CERTIFICACIÓN DE ADUANA\nSEGUROS SURA, S.A. RNC 1-01-00834-2\nCertificación No. 9456"), "Póliza de seguro");
    assert.equal(tipoPorEncabezado("CERTIFICACIÓN DE ADUANA\nAgencia Naviera XYZ\nNo. 9456"), null);
  });
  it("variantes de título aceptadas por tipo", () => {
    assert.equal(tipoPorEncabezado("ACME\nSALES INVOICE\nNo. 1"), "Factura comercial");
    assert.equal(tipoPorEncabezado("ACME\nFactura de Exportación\nNo. 1"), "Factura comercial");
    assert.equal(tipoPorEncabezado("MSC\nOCEAN BILL OF LADING\nShipper"), "Bill of Lading");
    assert.equal(tipoPorEncabezado("DHL\nHOUSE AIR WAYBILL\nShipper"), "Guía aérea");
    assert.equal(tipoPorEncabezado("ACME\nPACKING SLIP\nNo. 1"), "Lista de empaque");
    assert.equal(tipoPorEncabezado("ACME\nCAFTA-DR CERTIFICATE OF ORIGIN\nNo. 1"), "Certificado de origen");
    assert.equal(tipoPorEncabezado("ACME\nFUMIGATION CERTIFICATE\nNo. 1"), "Certificado Sanitario/Fitosanitario");
    assert.equal(tipoPorEncabezado("ACME\nCERTIFICATE OF QUALITY\nLot 1"), "Certificado de análisis");
  });
  it("«Invoice» a secas no decide por título: pasa a la lectura completa", () => {
    assert.equal(tipoPorEncabezado("Naviera XYZ\nINVOICE\nNo. 1"), null);
    assert.equal(tituloFacturaDudoso("Naviera XYZ\nINVOICE\nNo. 1"), true);
    assert.equal(tituloFacturaDudoso("Agencia\nFACTURA\nNCF B01"), true);
    assert.equal(tituloFacturaDudoso("ACME\nCOMMERCIAL INVOICE\nNo. 1"), false);
    assert.equal(tituloFacturaDudoso("ACME\nPACKING LIST\nInvoice ref 1"), false);
  });
  // Texto real (abreviado) de la factura de Bayside del 202612I464.
  const LIQUIDACION = "--- Página 1 ---\nSales Settlement Sheet\nId.: PROCGRANOS Procesadora De Granos Maguana SRL | Commodity: | BK | BLACK BEAN\nKM 22 Autopista Duarte | Date: | 11/24/2026\nPenetracion No 1, RNC 130-136386 | Settlement No.: 11233\nSold To: | Procesadora De Granos Maguana SRL\nDominican Republic\nContract / Ticket Summary\nNo. | Type | Date | Price Shipment Basis | Priced | Settled | Remaining | Gross - Discounts + Charges Settlement\n25600 FLAT 10/22/2026 | 66.75000 2026 | CIF Rio Haina | 4,700.000 | 3,760.000 940.000 | 250,980.00 250,980.00";
  it("«Sales Settlement Sheet» es Factura comercial solo con mercancía, precio y comprador", () => {
    assert.equal(liquidacionVenta(LIQUIDACION), "factura");
    assert.equal(otroSeguroPorTexto(LIQUIDACION), null);
    // Falta el comprador.
    assert.equal(liquidacionVenta(LIQUIDACION.replace("Sold To: | Procesadora De Granos Maguana SRL\n", "")), "otro");
    assert.equal(liquidacionVenta(LIQUIDACION.replace("Sold To: | Procesadora De Granos Maguana SRL", "Sold To:")), "otro");
    // Falta la mercancía (etiqueta vacía).
    assert.equal(liquidacionVenta(LIQUIDACION.replace("Commodity: | BK | BLACK BEAN", "Commodity:")), "otro");
    // Falta el precio con importe.
    assert.equal(liquidacionVenta(LIQUIDACION.split("\nContract / Ticket Summary")[0]!), "otro");
    assert.equal(otroSeguroPorTexto(LIQUIDACION.split("\nContract / Ticket Summary")[0]!), "liquidacion_venta");
    // Otro documento no es una liquidación.
    assert.equal(liquidacionVenta("ACME\nCOMMERCIAL INVOICE\nSold To: | Cliente SRL"), null);
  });
  it("los certificados de registro de plaguicidas son siempre «Otro»", () => {
    assert.equal(otroSeguroPorTexto("MINISTERIO DE AGRICULTURA\nDEPARTAMENTO DE SANIDAD VEGETAL\nCERTIFICADO DE REGISTRO\nNo. 2624"), "certificado_registro");
    assert.equal(certificadoRegistroProducto("República Dominicana\nCERTIFICADO DE REGISTRO DE PLAGUICIDAS\nRegistro 2624"), true);
    // OCR desordenado de un certificado real (palabras pegadas y fuera de orden).
    assert.equal(certificadoRegistroProducto("PLAGUICIDAS\nde | o | Vencimiento\nVEGETAL | mes\nE | vigenciaproductoFecha\nAGRICULTURA\nSANIDAD | de\nREGISTRO\nBAYER,S.\nDELTAMETRINA | de\nRENOVACION\ncomo | registrante, | de\nCERTIFICADOCERTIFICO:Bajo | FormuladorExportadorha por de | Fecha | Por\nUsadoFabricante | El legal | En"), true);
    // Un certificado de no objeción, un trámite VUCE o un permiso no son un certificado de registro.
    assert.equal(certificadoRegistroProducto("MINISTERIO DE AGRICULTURA\nCERTIFICADO DE NO OBJECION\nDivisión de Registro de Plaguicidas\nregistrante BAYER fabricante BAYER AG vigencia 30 días"), false);
    assert.equal(certificadoRegistroProducto("VUCE Detalle Solicitud CER-1226-2626046\nRegistrante | Fabricante | Registro | Certificado | Plaguicida | Vencimiento"), false);
    assert.equal(certificadoRegistroProducto("ACME\nPHYTOSANITARY CERTIFICATE\nNo. 1"), false);
    assert.equal(otroSeguroPorTexto("ACME\nCERTIFICATE OF ANALYSIS\nRegistro sanitario 123\nFabricante ACME"), null);
  });
  it("«Sales Settlement Sheet» incompleto y las cartas a un Ministerio son siempre «Otro»", () => {
    assert.equal(otroSeguroPorTexto("--- Página 1 ---\nSales Settlement Sheet\nId.: PROCGRANOS | Commodity: | BK"), "liquidacion_venta");
    assert.equal(tipoPorEncabezado("Sales Settlement Sheet\nId.: PROCGRANOS"), null);
    assert.equal(otroSeguroPorTexto("Syngenta Crop Protection S.A.\n26 Noviembre del 2026\nSeñores:\nMinisterio de Agricultura\nDepartamento de Sanidad Vegetal\nAsunto: Solicitud Expedición Permiso Aduanal"), "carta_ministerio");
    assert.equal(otroSeguroPorTexto("BIOQUIMICA INTERNACIONAL, SRL\nSeñores:\nMINISTERIO DE AGRICULTURA\nCiudad.-"), "carta_ministerio");
    assert.equal(otroSeguroPorTexto("Santo Domingo, D.N. | ////\n09 de dicembre del 2026 | Bayer S.A.\nBayer S.A.\nMinisterio de Agricultura | Avenida Winston Churchill\nDivisión de Registros de Pesticidas | Piso 8\nRef. Autorización Desaduanización de Productos\nEstimados señores:\nSe solicita la expedición del permiso aduanal"), "carta_ministerio");
    assert.equal(otroSeguroPorTexto("República Dominicana\nMINISTERIO DE AGRICULTURA\nCERTIFICADO DE NO OBJECION\nSeñores:\nDirección General de Aduanas\nCiudad"), null);
    // El permiso que emite el Ministerio no es una carta dirigida a él.
    assert.equal(otroSeguroPorTexto("MINISTERIO DE AGRICULTURA\nA U T O R I Z A C I O N\n1) Certificado de no objeción"), null);
    assert.equal(otroSeguroPorTexto("ACME\nCOMMERCIAL INVOICE\nSeñores:\nCliente SRL"), null);
  });
  it("el nombre del archivo solo sugiere un tipo cuando sugiere uno único", () => {
    assert.equal(pistaNombreArchivo("PROCESADORA 26-737 TO 26-742 INVOICE (8 FCL-SPLIT).pdf"), "Factura comercial");
    assert.equal(pistaNombreArchivo("Certificate_of_Insurance_T0100092642-3.pdf"), "Póliza de seguro");
    assert.equal(pistaNombreArchivo("SEGURO.pdf"), "Póliza de seguro");
    assert.equal(pistaNombreArchivo("OTD-BL SMLU9325175A.PDF"), "Bill of Lading");
    assert.equal(pistaNombreArchivo("OTD-Lista de empaque y CoAs Agrodetalles.pdf"), null);
    assert.equal(pistaNombreArchivo("OTD-CARTA DE AUTORIZACION.pdf"), null);
    assert.equal(pistaNombreArchivo("513544.pdf"), null);
  });
});

describe("costos, topes y presupuesto", () => {
  it("costo estimado según la tarifa del modelo", () => {
    assert.equal(costoEstimadoIa("google/gemini-3.8-flash", 1530, 1263), 0.023535);
    assert.equal(costoEstimadoIa("modelo/desconocido", 1000, 1000), 0);
  });
  it("normaliza el id devuelto por el proveedor", () => {
    assert.equal(modeloCatalogo("gpt-6-astra-2026-05-01", "openai/gpt-6-astra"), "openai/gpt-6-astra");
    assert.equal(modeloCatalogo("google/gemini-3.8-flash", "google/gemini-3.8-flash"), "google/gemini-3.8-flash");
  });
  it("el tope diario se alcanza al llegar al límite; sin límite nunca", () => {
    assert.equal(topeAlcanzado(2, 2), true);
    assert.equal(topeAlcanzado(1.99, 2), false);
    assert.equal(topeAlcanzado(100, null), false);
  });
  it("alerta cuando queda menos del 20 % del presupuesto", () => {
    assert.equal(presupuestoBajo(19.9), true);
    assert.equal(presupuestoBajo(20), false);
    assert.equal(presupuestoBajo(null), false);
  });
});
