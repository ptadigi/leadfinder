import { api } from './client';

interface PaymentCreateResponse {
  checkoutURL: string;
  formFields: Record<string, string>;
  invoiceNumber: string;
}

export async function createPayment(plan: string): Promise<PaymentCreateResponse> {
  return api.post<PaymentCreateResponse>('/payment/create', { plan });
}

export async function createSourceCodePayment(): Promise<PaymentCreateResponse> {
  return api.post<PaymentCreateResponse>('/payment/source-code/create', {});
}

export async function getPaymentStatus(invoice: string, token?: string): Promise<{
  status: string;
  plan: string;
  amount: number;
}> {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return api.get(`/payment/status/${invoice}${query}`);
}

export async function getSourceCodeZaloUrl(invoice: string, token?: string): Promise<{ zaloUrl: string }> {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return api.get(`/payment/source-code/zalo/${invoice}${query}`);
}
