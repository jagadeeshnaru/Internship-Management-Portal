import User from "../models/User.js";
import Project from "../models/Project.js";

const seedDB = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log("No users found in database. Seeding default accounts...");
      
      const defaultUsers = [
        {
          name: "System Admin",
          email: "admin@example.com",
          password: "password123",
          role: "admin",
          status: "approved",
          department: "Engineering",
          phone: "+1234567890",
          gender: "Male"
        },
        {
          name: "Dr. Sarah Connor",
          email: "mentor@example.com",
          password: "password123",
          role: "mentor",
          status: "approved",
          department: "Computer Science",
          phone: "+1234567891",
          gender: "Female"
        },
        {
          name: "Alex Mercer",
          email: "student@example.com",
          password: "password123",
          role: "student",
          status: "approved",
          department: "Software Engineering",
          phone: "+1234567892",
          gender: "Male",
          collegeName: "Tech University",
          yearOfStudy: "3rd Year",
          internshipMode: "work-from-home"
        },
        {
          name: "Jane Doe",
          email: "company@example.com",
          password: "password123",
          role: "company-admin",
          status: "approved",
          department: "Human Resources",
          phone: "+1234567893",
          gender: "Female"
        }
      ];

      for (const u of defaultUsers) {
        await User.create(u);
      }
      
      console.log("Database seeded successfully with default accounts!");
      console.log("- Admin: admin@example.com / password123");
      console.log("- Mentor: mentor@example.com / password123");
      console.log("- Student: student@example.com / password123");
      console.log("- Company Admin: company@example.com / password123");
    } else {
      console.log("Database already has users. Skipping user seed.");
    }

    // Seed default projects
    const projectCount = await Project.countDocuments();
    if (projectCount === 0) {
      console.log("No projects found in database. Seeding default projects...");
      
      const defaultProjects = [
        {
          title: "E-Commerce Web Platform",
          description: "Build a modern, responsive e-commerce web application with cart, checkout, payments, and admin panel utilizing React, Node.js, and MongoDB.",
          maxMembers: 12,
          domain: "Web Development",
          image: ""
        },
        {
          title: "Fitness & Wellness Mobile App",
          description: "Develop a cross-platform mobile app using React Native to track daily workouts, log meals, count calories, and provide health suggestions based on user profiles.",
          maxMembers: 12,
          domain: "App Development",
          image: ""
        },
        {
          title: "Threat Detection & Security Audit Dashboard",
          description: "Design a dashboard system that parses server logs, identifies suspicious traffic patterns, alerts administrators on potential breaches, and audits system health.",
          maxMembers: 12,
          domain: "Cyber Security",
          image: ""
        },
        {
          title: "Predictive Sales Analysis Engine",
          description: "Use Machine Learning regression models to predict retail product sales based on historical data, weather, local events, and advertising campaigns.",
          maxMembers: 12,
          domain: "Data Science",
          image: ""
        },
        {
          title: "Cloud Infrastructure Auto-Scaler",
          description: "Create an automated scripting server using AWS APIs that monitors server load metrics and scales EC2/Docker containers dynamically to minimize hosting costs.",
          maxMembers: 12,
          domain: "Cloud Computing",
          image: ""
        }
      ];

      for (const p of defaultProjects) {
        await Project.create(p);
      }
      console.log("Database seeded successfully with default projects!");
    } else {
      console.log("Database already has projects. Skipping project seed.");
    }
  } catch (error) {
    console.error("Error seeding database:", error.message);
  }
};

export default seedDB;
