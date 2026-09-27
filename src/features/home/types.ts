// Landing-page types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

export interface Testimonial {
  name: string;
  role: string;
  image: string;
  rating: number;
  feedback: string;
}
