"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { CheckoutRequest } from "@/lib/types";
import { submitCheckout } from "@/lib/api";

const initialState: CheckoutRequest = {
  name: "",
  email: "",
  address: "",
  postalCode: "",
};

export default function CheckoutForm() {
  const [formData, setFormData] = useState<CheckoutRequest>(initialState);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);

  const handleChange = (field: keyof CheckoutRequest, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors([]);
    setSuccess(false);

    const result = await submitCheckout(formData);

    if (result.ok) {
      setSuccess(true);
      setFormData(initialState);
      return;
    }

    setErrors(result.errors || ["Checkout failed"]);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="name"
        placeholder="Full name"
        required
        minLength={2}
        value={formData.name}
        onChange={(event) => handleChange("name", event.target.value)}
      />
      <input
        name="email"
        type="email"
        placeholder="Email address"
        required
        value={formData.email}
        onChange={(event) => handleChange("email", event.target.value)}
      />
      <input
        name="address"
        placeholder="Shipping address"
        required
        minLength={5}
        value={formData.address}
        onChange={(event) => handleChange("address", event.target.value)}
      />
      <input
        name="postalCode"
        placeholder="Postal code"
        pattern="\d{5}"
        required
        value={formData.postalCode}
        onChange={(event) => handleChange("postalCode", event.target.value)}
      />

      {errors.length > 0 && (
        <div className="errors">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      {success && <p className="success">Order placed successfully!</p>}

      <button type="submit">Place Order</button>
    </form>
  );
}
