# QDC Mini Assignment - Answers

## 1. Database Integration and Production Scaling

Migrating from an in-memory array to a production-ready data access layer involves several changes to ensure durability, concurrency, and performance:

*   **Database Migration**: Store orders and garments in a persistent relational database like **PostgreSQL** or **MySQL**. Dry-cleaning orders involve transactional integrity (e.g., payments, garment tracking, customer balances), making relational databases and ACID transactions highly suitable.
*   **ORM and Repository Pattern**: Integrate an ORM like **Prisma** or **TypeORM** in NestJS. We should abstract database queries into Repository classes or inject ORM repositories into services. This decouples business logic from database schema details, allows transaction boundaries to be managed cleanly, and facilitates testing with mock repositories.
*   **Database Schema & Indexes**: Create tables for `orders` and `garments` with a foreign key relationship (`garments.order_id -> orders.id`). Add indexes on frequently queried columns such as `garments.status`, `orders.customer_name`, and `orders.created_at`.
*   **Pagination & Query Limits**: Modify the `findAll()` method to accept limit, offset, or cursor-based pagination parameters (e.g., `findAll(page: number, limit: number)`). In a system with thousands of active orders, returning the entire dataset will cause memory issues and network degradation.
*   **Caching Layer**: Integrate **Redis** to cache slow-changing global configuration, item catalogs, pricing matrices, and store configurations. For read-heavy operations, cache the result of order summaries and list views, invalidating them only when relevant order write events occur.

## 2. API Design and Error Handling Tradeoffs

The current design of returning an `Order` or an `{ error: string }` payload on success (HTTP 200) has several drawbacks:

*   **Tradeoffs**:
    *   *Lack of Standard HTTP Semantics*: The client has to parse the response body of a successful (HTTP 200 OK) request to check if an error actually occurred (e.g., `if (data.error) ...`). Standard API clients and monitoring software rely on status codes to track errors (e.g., 4xx or 5xx).
    *   *Weak Type Safety / API Contracts*: In NestJS, returning union-like return types makes automatic documentation tools (like Swagger/OpenAPI) less effective and forces frontend clients to implement dynamic type guarding or handle optional fields.
    *   *Minimal Debug Context*: A simple string doesn't provide structured error metadata like error codes, missing fields, or validation details.

*   **Improvements**:
    *   **HTTP Status Codes**: If an order is not found, throw a NestJS built-in `NotFoundException`. NestJS will automatically return an **HTTP 404 Not Found** status code.
    *   **Standardized Error Responses**: Implement a global Exception Filter to format all error messages uniformly. For example:
        ```json
        {
          "statusCode": 404,
          "timestamp": "2026-06-01T14:15:00.000Z",
          "path": "/api/orders/ORD-9999",
          "message": "Order with id ORD-9999 not found",
          "errorCode": "ORDER_NOT_FOUND"
        }
        ```
    *   **Input Validation & DTOs**: Create DTOs (Data Transfer Objects) for path/query parameters and validate them using `ValidationPipe` with `class-validator` (e.g., ensuring `id` formats match a regex pattern).

## 3. Frontend Architecture for Maintainability

To scale the frontend to handle pagination, filters, and complex API updates:

*   **State Management & Fetching Library**: Adopt **TanStack Query (React Query)** or **SWR**. It handles caching, deduplication of requests, automatic polling/refetching on window focus, and background sync. It also manages state variables (like `isLoading`, `isError`, and `data`) natively, removing boilerplate from `useEffect`.
*   **API Service Layer**: Move API endpoints into a dedicated module/service directory (e.g., `src/services/api.ts`). Use `axios` or a wrapper around `fetch` configured with base URLs and interceptors for headers, authorization, and generic error handling.
*   **Custom React Hooks**: Encapsulate queries and data-manipulation logic within custom hooks. For example:
    ```typescript
    export const useOrders = (filters: OrderFilters) => {
      return useQuery({
        queryKey: ['orders', filters],
        queryFn: () => fetchOrders(filters),
      });
    };
    ```
*   **URL-Driven State**: Store filter options, search queries, and active page numbers in the URL using query parameters (e.g., via `react-router-dom` or `URLSearchParams`). This makes user filter selections shareable, bookmarkable, and supports native browser navigation (back/forward).
*   **Component Composition**: Split components into pure/presentational components (e.g., `<OrderCard />`, `<StatusBadge />`) and smart/container components (e.g., `<OrdersDashboard />`).

## 4. Evolving the QDC Domain Model

The current models represent a very basic view. Real-world laundry workflows require a richer structure:

*   **Missing Fields / Edge Cases**:
    *   *Service Type & Rates*: Each garment needs a service specification (e.g., "Dry Clean", "Wash & Fold", "Iron Only") and an associated price, tax, and discount rate.
    *   *Pre-Existing Condition / Photos*: Customers often claim items were damaged in the laundry. We need a `defects: string[]` or `notes` field (e.g., "broken zipper", "stain on left sleeve") and support for attachments (photos taken at the counter).
    *   *Barcode / Tag ID*: Garments are sorted and assembled physically using tags. We need a unique `tagId: string` for each garment to trace it on the shop floor.
    *   *Logistics & Delivery*: An order needs a `deliveryType` ("Home Delivery" vs "Store Pickup") and fields like `scheduledDeliveryDate`, `deliveryAddress`, and `deliveryCourierId`.
    *   *Billing & Payments*: We need fields like `totalAmount`, `paidAmount`, `paymentStatus` (`unpaid`, `partially_paid`, `paid`), and `paymentMode` (`cash`, `card`, `upi`, `wallet`).
    *   *Prepaid/Packages*: Large-scale laundry businesses use prepaid package/wallet deductions. We need a correlation to prepaid package memberships.

*   **Evolved Schema Concept**:
    ```typescript
    interface ServiceType {
      id: string;
      name: string; // e.g., Dry Clean
      price: number;
    }

    interface Garment {
      id: string;
      description: string;
      service: ServiceType;
      price: number;
      status: GarmentStatus;
      tagId: string;
      defects: string[];
      remarks?: string;
    }

    interface Order {
      id: string;
      customerId: string; // Ref to Customer profile
      storeId: string; // Multi-store support
      createdAt: string;
      scheduledDeliveryDate: string;
      status: 'pending' | 'processing' | 'ready_for_delivery' | 'delivered';
      garments: Garment[];
      billing: {
        subtotal: number;
        discount: number;
        tax: number;
        total: number;
        paidAmount: number;
        paymentStatus: 'unpaid' | 'partial' | 'paid';
      };
    }
    ```

## 5. Risks and Best Practices for AI-Generated Code

Relying on AI-generated code introduces distinct operational and security risks:

*   **Key Risks**:
    *   *Security Holes*: Lack of authentication/authorization validation, input sanitization issues, and vulnerability to injection attacks (like SQL injection).
    *   *Neglected Edge Cases*: AI-generated code frequently misses edge cases such as network timeouts, database connection drops, memory leaks (e.g., unbound event listeners), or concurrent request race conditions.
    *   *Stale/Incorrect Idioms*: AI code can use outdated dependencies or non-idiomatic framework practices that compile but degrade maintainability.

*   **Review & Debugging Practices**:
    *   **Thorough Code Reviews**: Mandate human peer review (pull request checklists) focusing specifically on logic validation, authorization policies, and error handling.
    *   **Automated Testing**: Implement unit tests (for domain service logic) and integration tests (e.g., using Supertest for controller endpoints) to guarantee functional coverage.
    *   **Security & Linting Pipelines**: Integrate tools like SonarQube, Snyk, and ESLint/TSLint in CI/CD to catch code quality and security issues automatically.
    *   **Sanity & Load Testing**: Perform boundary condition analysis and run stress testing under concurrency simulating multi-user POS traffic.

## 6. Real-Time Status Updates and Tradeoffs

To implement real-time updates for garments transitioning between statuses (e.g., received -> in_cleaning -> ready):

*   **Approaches**:
    1.  **Short Polling (HTTP)**: Client sends requests to `GET /api/orders` (or a delta endpoint) every 5-10 seconds.
    2.  **Server-Sent Events (SSE)**: Client opens a persistent uni-directional HTTP connection to the backend. The server broadcasts JSON streams when statuses change.
    3.  **WebSockets (Socket.io / NestJS Gateways)**: Establish a full-duplex persistent connection between server and client.

*   **Tradeoffs**:
    *   *Short Polling*:
        *   *Pros*: Extremely simple to implement; works out of the box with HTTP caching and requires no special backend configuration.
        *   *Cons*: Generates high traffic volume on the database and server even when no statuses have changed; creates noticeable latency between status updates (up to the poll interval).
    *   *Server-Sent Events (SSE)*:
        *   *Pros*: Standard HTTP-based protocol; built-in auto-reconnection; excellent for unidirectional dashboards (server pushing updates to client) without full socket state overhead.
        *   *Cons*: Uni-directional only; maximum connection limit (6 connections per browser tab on HTTP/1.1; resolved by using HTTP/2).
    *   *WebSockets*:
        *   *Pros*: Extremely low latency; bi-directional communication (ideal if client wants to send instant commands back).
        *   *Cons*: High architecture complexity; stateful server connections mean scaling requires sticky sessions, Redis pub/sub adaptors, and handling reconnection states.
