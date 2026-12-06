interface InteriorPayment {
    id: string;
    interiorId: string;
    projectId?: string | null;
    projectName?: string | null;
    amount: number | any;
    type: string;
    paymentMode?: string | null;
    paymentDate: Date;
    remarks?: string | null;
    createdAt: Date;
    interior?: {
        name: string;
    };
    project?: {
        name: string;
    } | null;
}

interface InteriorPaymentData {
    interiorId: string;
    projectId?: string | null;
    projectName?: string | null;
    amount: number | any;
    type?: string;
    paymentMode?: string | null;
    paymentDate: string;
    remarks?: string | null;
}

export type { InteriorPayment, InteriorPaymentData };
