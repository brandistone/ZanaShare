// this file is the helper that talks to the backend API. It uses the axios library to make HTTP requests to the backend server. The baseURL is set to 'http://localhost:8000/api/', which is the URL of the backend server. The code also includes an interceptor that adds an Authorization header with a JWT token to each request if the token is present in local storage. This allows the frontend to authenticate requests to the backend API.
import axios from 'axios';
const api = axios.create({
    baseURL: 'http://localhost:8000/api/',
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    }
);

export default api;