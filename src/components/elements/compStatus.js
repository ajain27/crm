const STATUS_LABELS = {
  sold: "Sold",
  pending: "Pending",
  active: "For sale",
  listed: "Listed",
};

export const compStatusLabel = (status) => STATUS_LABELS[status] || "";
