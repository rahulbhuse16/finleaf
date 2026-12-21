FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp compile jar:jar spring-boot:repackage

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/financial-tracker-*.jar app.jar
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
