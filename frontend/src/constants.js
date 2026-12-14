export const CATEGORIES = [
    { value: "electrical", label: "Electrical"},
    { value: "plumbing", label: "plumbing"},
    { value: "painting", label: "painting"},
    { value: "carpentry", label: "carpentry"},

];

export const LISTING_TYPES = [
    { value: "rent", label: "For rent"},
    { value: "sale", label: "Sale"},

]

// The two account types. value must match ROLES in accounts/models.py exactly.
// desc is the sentence shown on the registration cards.
export const ROLES = [
  { value: "owner", label: "Owner", desc: "I want to list tools to rent out or sell." },
  { value: "customer", label: "Renter / Buyer", desc: "I want to rent or buy tools." },
];



// Turns a stored value like "carpentry" into its label "Carpentry".
// find() returns the first item that matches; if none matches, we show the raw value.
export function labelFor(list, value) {
    const item = list.find((x) => x.value === value);
    return item ? item.label : value;
}

// Formats a number or numeric text as money: money("8500.00") gives "KES 8,500".
// Used by the cart, orders and cards so every price looks the same.
export const money = (value) => "KES " + Number(value).toLocaleString();
