import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import random
import os

class ExpenseDataGenerator:
    def __init__(self, seed=42):
        self.seed = seed
        np.random.seed(seed)
        random.seed(seed)
        
        self.categories = [
            "Food", "Travel", "Shopping", "Utilities", 
            "Rent", "Entertainment", "Subscriptions", "Miscellaneous"
        ]
        
        self.payment_methods = ["UPI", "Credit Card", "Debit Card", "Cash", "Net Banking"]
        
        # Descriptions per category
        self.descriptions = {
            "Food": ["Zomato order", "Swiggy order", "Grocery supermarket", "Local tea stall", "Cafe coffee day", "Fine dining dinner", "McDonalds lunch", "Organic veggies shop"],
            "Travel": ["Uber ride", "Metro recharge", "Petrol pump", "Auto fare", "Airline ticket", "Hotel booking", "Train ticket", "Toll tax payment"],
            "Shopping": ["Amazon purchase", "Myntra shopping", "Mall clothing", "Electronics purchase", "Footwear store", "Decathlon sports", "Gift store"],
            "Utilities": ["Electricity bill", "Water bill", "Broadband internet", "Mobile recharge", "Gas cylinder booking"],
            "Rent": ["Monthly house rent", "PG accommodation rent"],
            "Entertainment": ["PVR Movie tickets", "Spotify premium", "Gaming zone", "Concert tickets", "Bowling alley", "Bar and lounge", "BookMyShow booking"],
            "Subscriptions": ["Netflix monthly", "Amazon Prime annual", "GitHub Copilot", "Medium subscription", "YouTube Premium", "Gym membership"],
            "Miscellaneous": ["Courier charge", "Photocopy shop", "Temple donation", "Key repair", "Emergency cash transfer"]
        }

    def generate_base_dataset(self, start_date_str="2026-01-01", days=150):
        start_date = datetime.strptime(start_date_str, "%Y-%m-%d")
        records = []
        
        # Generate transactions day-by-day
        for d in range(days):
            current_date = start_date + timedelta(days=d)
            is_weekend = current_date.weekday() in [5, 6]
            day_of_month = current_date.day
            
            # --- 1. Rent (Once a month, around the 1st-3rd) ---
            if day_of_month == 1:
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": "10:30",
                    "Category": "Rent",
                    "Amount": float(np.random.randint(22000, 28000)),
                    "Description": random.choice(self.descriptions["Rent"]),
                    "Payment_Method": random.choice(["Net Banking", "UPI"]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                
            # --- 2. Utilities (Once a month, around the 10th) ---
            if day_of_month == 10:
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": "14:15",
                    "Category": "Utilities",
                    "Amount": float(np.random.randint(2500, 5500)),
                    "Description": random.choice(self.descriptions["Utilities"]),
                    "Payment_Method": random.choice(["Net Banking", "UPI"]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                
            # --- 3. Subscriptions (Fixed dates) ---
            if day_of_month == 15:
                # Netflix
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": "08:00",
                    "Category": "Subscriptions",
                    "Amount": 649.0,
                    "Description": "Netflix monthly",
                    "Payment_Method": "Credit Card",
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                # GitHub
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": "08:05",
                    "Category": "Subscriptions",
                    "Amount": 820.0,
                    "Description": "GitHub Copilot",
                    "Payment_Method": "Credit Card",
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
            
            # Gym membership (on the 5th)
            if day_of_month == 5:
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": "11:00",
                    "Category": "Subscriptions",
                    "Amount": 2000.0,
                    "Description": "Gym membership",
                    "Payment_Method": "Debit Card",
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                
            # --- 4. Daily / Frequent Expenses (Food, Travel, Shopping, Entertainment) ---
            # Food: 1 to 3 times a day
            num_food = np.random.choice([1, 2, 3], p=[0.2, 0.6, 0.2])
            for _ in range(num_food):
                hour = np.random.randint(8, 23)
                minute = np.random.randint(0, 59)
                time_str = f"{hour:02d}:{minute:02d}"
                amount = float(np.random.exponential(scale=350) + 80) # typical: 80 - 1500
                if is_weekend:
                    amount *= 1.8 # spend more on weekends
                
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": time_str,
                    "Category": "Food",
                    "Amount": round(amount, 2),
                    "Description": random.choice(self.descriptions["Food"]),
                    "Payment_Method": np.random.choice(self.payment_methods, p=[0.5, 0.2, 0.2, 0.1, 0.0]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                
            # Travel: Monday to Friday (regular commute) or weekends (leisure)
            if not is_weekend:
                # Regular commute
                for commute_time in ["09:15", "18:30"]:
                    records.append({
                        "Date": current_date.strftime("%Y-%m-%d"),
                        "Time": commute_time,
                        "Category": "Travel",
                        "Amount": float(np.random.randint(80, 220)),
                        "Description": random.choice(["Uber ride", "Metro recharge", "Auto fare"]),
                        "Payment_Method": "UPI",
                        "Is_Anomaly": False,
                        "Anomaly_Type": "Normal"
                    })
            else:
                # Weekend travel
                if np.random.rand() > 0.4:
                    hour = np.random.randint(10, 21)
                    records.append({
                        "Date": current_date.strftime("%Y-%m-%d"),
                        "Time": f"{hour:02d}:45",
                        "Category": "Travel",
                        "Amount": float(np.random.randint(400, 1500)),
                        "Description": "Petrol pump",
                        "Payment_Method": random.choice(["Debit Card", "Credit Card", "UPI"]),
                        "Is_Anomaly": False,
                        "Anomaly_Type": "Normal"
                    })

            # Shopping: Mostly on weekends, occasional weekday
            shopping_chance = 0.6 if is_weekend else 0.15
            if np.random.rand() < shopping_chance:
                hour = np.random.randint(11, 21)
                minute = np.random.randint(0, 59)
                amount = float(np.random.randint(800, 6500))
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": f"{hour:02d}:{minute:02d}",
                    "Category": "Shopping",
                    "Amount": amount,
                    "Description": random.choice(self.descriptions["Shopping"]),
                    "Payment_Method": np.random.choice(["Credit Card", "Debit Card", "UPI"], p=[0.5, 0.3, 0.2]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })

            # Entertainment: mostly weekends
            entertainment_chance = 0.5 if is_weekend else 0.1
            if np.random.rand() < entertainment_chance:
                hour = np.random.randint(17, 23)
                amount = float(np.random.randint(500, 3000))
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": f"{hour:02d}:30",
                    "Category": "Entertainment",
                    "Amount": amount,
                    "Description": random.choice(self.descriptions["Entertainment"]),
                    "Payment_Method": random.choice(["Credit Card", "UPI"]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })

            # Miscellaneous: occasional
            if np.random.rand() < 0.08:
                hour = np.random.randint(9, 21)
                amount = float(np.random.randint(50, 800))
                records.append({
                    "Date": current_date.strftime("%Y-%m-%d"),
                    "Time": f"{hour:02d}:15",
                    "Category": "Miscellaneous",
                    "Amount": amount,
                    "Description": random.choice(self.descriptions["Miscellaneous"]),
                    "Payment_Method": random.choice(["Cash", "UPI"]),
                    "Is_Anomaly": False,
                    "Anomaly_Type": "Normal"
                })
                
        df = pd.DataFrame(records)
        df['Date'] = pd.to_datetime(df['Date'])
        # Sort by Date and Time
        df = df.sort_values(by=['Date', 'Time']).reset_index(drop=True)
        return df

    def inject_anomalies(self, df):
        df_copy = df.copy()
        n_records = len(df_copy)
        
        # We will inject 6 specific anomalies at distinct locations
        # 1. Global Spike Anomaly (Extremely high Food amount)
        food_indices = df_copy[df_copy['Category'] == 'Food'].index
        if len(food_indices) > 5:
            idx_food = food_indices[int(len(food_indices) * 0.15)]
            df_copy.loc[idx_food, 'Amount'] = 45200.0
            df_copy.loc[idx_food, 'Description'] = "Expensive Food Outing / Catering"
            df_copy.loc[idx_food, 'Is_Anomaly'] = True
            df_copy.loc[idx_food, 'Anomaly_Type'] = "Global Outlier (High Amount)"
        
        # 2. Contextual Anomaly - Rent amount under Category Food
        if len(food_indices) > 10:
            idx_context = food_indices[int(len(food_indices) * 0.35)]
            df_copy.loc[idx_context, 'Amount'] = 24500.0
            df_copy.loc[idx_context, 'Description'] = "Organic Groceries Bulk (Actually Rent)"
            df_copy.loc[idx_context, 'Is_Anomaly'] = True
            df_copy.loc[idx_context, 'Anomaly_Type'] = "Contextual (High Category Amount)"
        
        # 3. Contextual Anomaly - Late-Night Shopping
        shop_indices = df_copy[df_copy['Category'] == 'Shopping'].index
        if len(shop_indices) > 5:
            idx_night = shop_indices[int(len(shop_indices) * 0.55)]
            df_copy.loc[idx_night, 'Time'] = "03:14"
            df_copy.loc[idx_night, 'Amount'] = 18500.0
            df_copy.loc[idx_night, 'Description'] = "Amazon Electronics Order (Night)"
            df_copy.loc[idx_night, 'Is_Anomaly'] = True
            df_copy.loc[idx_night, 'Anomaly_Type'] = "Contextual (Unusual Time)"
        
        # 4. Collective Anomaly - Duplicate Subscription Billing
        sub_records = df_copy[df_copy['Category'] == 'Subscriptions']
        if len(sub_records) > 0:
            idx_sub = sub_records.index[0]
            base_rec = df_copy.loc[idx_sub].to_dict()
            
            # Add duplicates
            for i in range(1, 3):
                dup_rec = base_rec.copy()
                dup_rec['Time'] = f"08:{i*5:02d}"
                dup_rec['Is_Anomaly'] = True
                dup_rec['Anomaly_Type'] = f"Duplicate Charge (Subscription Leak)"
                
                df_copy = pd.concat([df_copy.iloc[:idx_sub], pd.DataFrame([dup_rec]), df_copy.iloc[idx_sub:]]).reset_index(drop=True)
                n_records += 1
                idx_sub += 1
                
        # 5. Collective Anomaly - Card Theft Rapid Charge Burst
        idx_burst = int(n_records * 0.8)
        if idx_burst < len(df_copy):
            burst_date = df_copy.loc[idx_burst, 'Date']
            burst_records = []
            for i in range(4):
                burst_records.append({
                    "Date": burst_date,
                    "Time": f"22:{15 + i*2:02d}",
                    "Category": "Shopping",
                    "Amount": 9500.0,
                    "Description": f"Foreign Store Txn #{i+1}",
                    "Payment_Method": "Credit Card",
                    "Is_Anomaly": True,
                    "Anomaly_Type": "Card Cloning / Fraud Burst"
                })
            df_copy = pd.concat([df_copy.iloc[:idx_burst], pd.DataFrame(burst_records), df_copy.iloc[idx_burst:]]).reset_index(drop=True)
        
        # 6. Global Anomaly - Huge Travel Expense
        travel_indices = df_copy[df_copy['Category'] == 'Travel'].index
        if len(travel_indices) > 5:
            idx_travel = travel_indices[-5]
            df_copy.loc[idx_travel, 'Amount'] = 89000.0
            df_copy.loc[idx_travel, 'Description'] = "International Flight Booking"
            df_copy.loc[idx_travel, 'Is_Anomaly'] = True
            df_copy.loc[idx_travel, 'Anomaly_Type'] = "Global Outlier (High Amount)"
        
        df_copy['Date'] = pd.to_datetime(df_copy['Date'])
        df_copy = df_copy.sort_values(by=['Date', 'Time']).reset_index(drop=True)
        
        # Generate ID
        df_copy.insert(0, "Transaction_ID", [f"TXN-{1000 + i}" for i in range(len(df_copy))])
        return df_copy

def get_or_create_dataset(filepath="data/expenses.csv", days=180, seed=42):
    dir_path = os.path.dirname(filepath)
    if dir_path != "" and not os.path.exists(dir_path):
        os.makedirs(dir_path, exist_ok=True)
        
    generator = ExpenseDataGenerator(seed=seed)
    df_base = generator.generate_base_dataset(days=days)
    df_final = generator.inject_anomalies(df_base)
    
    df_final.to_csv(filepath, index=False)
    return df_final
