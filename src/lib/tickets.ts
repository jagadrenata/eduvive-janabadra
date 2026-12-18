export type TicketPriority = "rendah" | "sedang" | "tinggi";
export type TicketStatus = "open" | "dijawab" | "selesai";

export const TICKET_PRIORITIES: TicketPriority[] = ["rendah", "sedang", "tinggi"];

export const TICKET_PRIORITY_LABEL: Record<TicketPriority, string> = {
  rendah: "Rendah",
  sedang: "Sedang",
  tinggi: "Tinggi",
};

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Terbuka",
  dijawab: "Dijawab admin",
  selesai: "Selesai",
};

export const MAX_TICKET_FILE_BYTES = 5 * 1024 * 1024;

export const TICKET_FILE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
];

export function ticketPriorityLabel(value: string): string {
  return TICKET_PRIORITY_LABEL[value as TicketPriority] ?? value;
}

export function ticketStatusLabel(value: string): string {
  return TICKET_STATUS_LABEL[value as TicketStatus] ?? value;
}
