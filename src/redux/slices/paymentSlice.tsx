import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

export const payBillByStripe = createAsyncThunk(
  "pay_bill_by_stripe",
  async (
    { amount, studentCode, studentName, method, semester, pin }: { amount: string; studentCode: string; studentName: string; method: string; semester: number; pin: string },
    { rejectWithValue }
  ) => {
    try {
      const res = await axios.post("/api/payment", { amount, studentCode, studentName, method, semester, pin });
      return res.data;
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message || "Something went wrong";
      return rejectWithValue(message);
    }
  }
);

const slice = createSlice({
  name: "pay_bill_by_stripe",
  initialState: { loading: false, data: {}, error: "" },
  reducers: { reset: (state) => { state.loading = false; state.data = {}; state.error = ""; } },
  extraReducers: (builder) => {
    builder.addCase(payBillByStripe.pending, (state) => { state.loading = true; state.data = {}; state.error = ""; });
    builder.addCase(payBillByStripe.fulfilled, (state, action) => { state.loading = false; state.data = action.payload; state.error = ""; });
    builder.addCase(payBillByStripe.rejected, (state, action) => { state.loading = false; state.data = {}; state.error = action.payload as string; });
  },
});

export const { reset } = slice.actions;
export default slice.reducer;
