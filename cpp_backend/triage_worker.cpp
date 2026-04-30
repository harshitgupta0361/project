#include <iostream>
#include <string>
#include <map>
#include <random>
// #include <nlohmann/json.hpp> // Assuming we would use this in a real environment
// For prototype, we will parse simply or rely on basic string matching

using namespace std;

// Generate random ID
string generatePatientID() {
    const string chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    string id = "PT-";
    random_device rd;
    mt19937 generator(rd());
    uniform_int_distribution<> distribution(0, chars.size() - 1);
    
    for (int i = 0; i < 6; ++i) {
        id += chars[distribution(generator)];
    }
    return id;
}

int main() {
    // In a real application, we would read JSON from std::cin
    // Example: {"primary_symptom":"Chest Pain","department":"Cardiology","urgency":"High",...}
    
    string inputData;
    if (!getline(cin, inputData)) {
        cerr << "Failed to read from stdin" << endl;
        return 1;
    }

    // A very primitive parser for the mock prototype
    // Searching for keywords
    string department = "General";
    string urgency = "Low";
    
    if (inputData.find("\"department\":\"Cardiology\"") != string::npos || inputData.find("Cardiology") != string::npos) {
        department = "Cardiology";
    } else if (inputData.find("Dermatology") != string::npos) {
        department = "Dermatology";
    }

    if (inputData.find("High") != string::npos) {
        urgency = "High";
    }

    string roomNumber = "Room 101";
    if (department == "Cardiology") {
        roomNumber = "Room 305 (Cardiac ER)";
    }

    // Logic: if Urgency is High, prioritize queue number
    int queueNumberBase = (urgency == "High") ? 1 : 50;
    
    random_device rd;
    mt19937 gen(rd());
    uniform_int_distribution<> dis(0, 9);
    int queueNum = queueNumberBase + dis(gen);

    string patientID = generatePatientID();

    // Output JSON string to stdout
    cout << "{"
         << "\"patient_id\": \"" << patientID << "\","
         << "\"queue_number\": \"Q-" << queueNum << "\","
         << "\"room_number\": \"" << roomNumber << "\","
         << "\"department\": \"" << department << "\","
         << "\"urgency\": \"" << urgency << "\""
         << "}" << endl;

    return 0;
}
