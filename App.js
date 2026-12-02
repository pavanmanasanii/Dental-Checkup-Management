import { Component } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import { PostcheckupreportsWrapper } from './components/Postcheckupreports'
import Login from "./components/Login";
import Register from "./components/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import PatientLayout from "./components/PatientLayout/PatientLayout";
import DentistLayout from "./components/DentistLayout/DentistLayout";
import PatientDashboard from "./components/PatientDashboard";
import CheckupReports from "./components/CheckupReports";
import CheckupRequest from "./components/CheckupRequest";
import ReportItemDetails from "./components/ReportItemDetails";
import DentistDashboard from "./components/DentistDashboard";
import Postcheckupreports from "./components/Postcheckupreports";
import NotFound from "./components/NotFound";
import AuthContext from "./context/AuthContext";

class App extends Component {
  state = { token: "", role: "", dentistsList: [] };

  setAuth = (token, role) => this.setState({ token, role });
  setDentists = dentistsList => this.setState({ dentistsList });

  render() {
    const { token, role, dentistsList } = this.state;

    return (
      <AuthContext.Provider value={{ token, role, dentistsList, setAuth: this.setAuth, setDentists: this.setDentists }}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Patient Routes */}
          <Route path="/patient" element={<ProtectedRoute role="patient"><PatientLayout /></ProtectedRoute>}>
            <Route path="dashboard" element={<PatientDashboard />} />
            <Route path="checkupreports" element={<CheckupReports />} />
            <Route path="/patient/checkuprequest" element={<CheckupRequest />} />
            <Route path="checkupreports/:reportId" element={<ReportItemDetails />} />
          </Route>

          {/* Dentist Routes */}
          <Route path="/dentist" element={<ProtectedRoute role="dentist"><DentistLayout /></ProtectedRoute>}>
            <Route path="/dentist/dashboard" element={<DentistDashboard />} />
            {/* <Route path="/dentist/checkupreports/:reportId" element={<Postcheckupreports />} /> */}
            <Route path="/dentist/checkupreports/:request_id" element={<PostcheckupreportsWrapper />} />
          </Route>

          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthContext.Provider>
    );
  }
}

export default App;
