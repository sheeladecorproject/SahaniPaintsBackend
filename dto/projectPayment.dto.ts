interface ProjectPayment {
    id: string;
    projectId: string | null;
    projectName?: string | null;
    customerId?: string | null;
    customerName?: string | null;
    amount: number | any;
    type: string;
    paymentMode?: string | null;
    paymentDate: Date;
    remarks?: string | null;
    createdAt: Date;
    project?: {
        name: string;
        customerId?: string | null;
    } | null;
    customer?: {
        id: string;
        name: string;
    } | null;
}

interface ProjectPaymentData {
    projectId?: string | null;
    projectName?: string | null;
    customerId?: string | null;
    customerName?: string | null;
    amount: number | any;
    type?: string;
    paymentMode?: string | null;
    paymentDate: string;
    remarks?: string | null;
}

export type { ProjectPayment, ProjectPaymentData };
