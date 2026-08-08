# Stage 1: Build the Spring Boot application
FROM maven:3.9-eclipse-temurin-17-alpine AS builder

WORKDIR /app

# Copy pom.xml first to cache dependencies
COPY pom.xml .

RUN mvn dependency:go-offline -B

# Copy source code and build the application
COPY src ./src

RUN mvn clean package -DskipTests -B


# Stage 2: Run the Spring Boot application
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

# Copy the generated JAR from the builder stage
COPY --from=builder /app/target/brownpos-backend-1.0.0.jar app.jar

EXPOSE 8081

ENTRYPOINT ["java", "-jar", "app.jar"]