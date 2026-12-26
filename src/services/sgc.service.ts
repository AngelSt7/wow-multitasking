import { ApiClient, type ApiResult } from "../http/axios.service";

export interface ContactosList {
    instalacion: any[];
    averia: any[];
    facturacion: any[];
}

export interface ClienteInfo {
    riesgo_financiero: string | null;
    tipo_documento: string | null;
    nro_documento: string | null;
    nombre: string | null;
    celular: string | null;
    telefono: string | null;
    operador_portabilidad: string | null;
    telefono_portabilidad: string | null;
    celular_segundo: string | null;
    celular_tercero: string | null;
    direccion_cobertura: string | null;
    unidad: string | null;
    contactos: ContactosList;
    direccion_instalacion: string | null;
    latitud: string | null;
    logitud: string | null; // (Nota: viene con 'logitud' en el JSON original)
    departamento: string | null;
    provincia: string | null;
    distrito: string | null;
    ubigeo: string | null;
}

export interface SgcServiceResponse {
    lead_contrato_path: string | null;
    client_service_group_active_at: string | null;
    client_id: number | null;
    client_finantial_risk_id: number | null;
    client_identity_document_type_id: number | null;
    client_identity_document_number: string | null;
    client_name: string | null;
    client_lastname: string | null;
    client_mother_lastname: string | null;
    client_cellphone_number: string | null;
    client_telephone_number: string | null;
    client_cellphone_number_2: string | null;
    client_cellphone_number_wsp_3: string | null;
    client_address: string | null;
    client_installation_contacts: string | null;
    client_billing_contacts: string | null;
    client_breakdown_contacts: string | null;
    lead_id: number;
    lead_finantial_risk_id: number | null;
    lead_identity_document_type_id: number | null;
    lead_identity_document_number: string | null;
    lead_name: string | null;
    lead_lastname: string | null;
    lead_mother_lastname: string | null;
    lead_cellphone_number: string | null;
    lead_telephone_number: string | null;
    lead_operador_porta: string | null;
    lead_telefono_porta: string | null;
    lead_cellphone_number_2: string | null;
    lead_cellphone_number_wsp_3: string | null;
    lead_address: string | null;
    lead_preclient_origin: string | null;
    lead_origen_sale: string | null;
    lead_installation_contacts: string | null;
    lead_billing_contacts: string | null;
    lead_breakdown_contacts: string | null;
    lead_payment_upfront: boolean;
    unidad_lead_description: string | null;
    report_type_id: number;
    report_type_description: string | null;
    riesgo_visita_id: number | null;
    riesgo_visita_description: string | null;
    type_sale_description: string | null;
    code: string;
    code_zendesk: string | null;
    client_service_group_addons_id: number | null;
    plan_nombre: string | null;
    plan_monto: string | null;
    tipo_plan_b2b_description: string | null;
    criticidad: string | null;
    lead_upfront: number | null;
    contrato_voz: string | null;
    contrato_zytrust: string | null;
    cliente: ClienteInfo;
    evidencias: any[];
}

export class SgcService {

    private static readonly BASE_URL = 'https://api.wowperu.pe/api/v2/csg/detalle-servicio';

    private static async getInfo(id: string | number): Promise<ApiResult<SgcServiceResponse>> {
        const token = localStorage.getItem('token');
        const url = `${this.BASE_URL}/${id}/informacion-cliente`;

        const prueba = await ApiClient.get<any>(url, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        console.log('prueba', prueba);
        return prueba;
    }

public static async buildMessage(id: string | number, __: string) {
        const info = await this.getInfo(id);
        const cli = info.data;
        const clienteInfo = cli?.cliente ;
// • HORARIO AGENDADO: *${horarioAgendado}*

        return `✅ SIGUIENTE
──────────────────────────────
• TIPO DE VISITA: *INSTALACIÓN DE SERVICIO*
• ESTADO: *${cli?.report_type_description || 'Sin reporte'}*

🧾 DATOS
• CÓDIGO: ${cli?.code}
• DNI: ${clienteInfo?.nro_documento || cli?.lead_identity_document_number}
• UNIDAD: ${cli?.unidad_lead_description}

👤 CLIENTE
• NOMBRE: ${clienteInfo?.nombre}
• CELULAR: ${clienteInfo?.celular}
• CELULAR 2: ${clienteInfo?.celular_segundo || 'NO REGISTRA'}
• WHATSAPP: ${cli?.lead_cellphone_number_wsp_3 || clienteInfo?.celular}

📍 UBICACIÓN
• DIR. INSTALACIÓN: ${clienteInfo?.direccion_instalacion}
• DIR. COBERTURA: ${clienteInfo?.direccion_cobertura}
• DISTRITO: ${clienteInfo?.distrito}
• PROVINCIA: ${clienteInfo?.provincia}
• DEPARTAMENTO: ${clienteInfo?.departamento}

📦 SERVICIO
• PLAN: ${cli?.plan_nombre} | Monto: S/ ${cli?.plan_monto}

📊 EXTRAS
• RIESGO FINANCIERO: ${clienteInfo?.riesgo_financiero || 'Sin evaluación'}
• TIPO DE VENTA: ${cli?.type_sale_description}
• INICIO VENTA: ${cli?.lead_preclient_origin} | CIERRE: ${cli?.lead_origen_sale}
• CONTRATO VOZ: ${cli?.contrato_voz} | ZYTRUST: ${cli?.contrato_zytrust}`;
    }


}