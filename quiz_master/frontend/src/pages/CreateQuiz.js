import React, { useState } from "react";
import { jsPDF } from "jspdf";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { apiUrl } from "../config";
import { Page, Header } from "./AdminPanel";
import { AnimatedCard, AnimatedModal, AnimatedSection } from "../components/MotionContainers";
import AiGenerateQuizModal from "../components/AiGenerateQuizModal";
import QuestionImageField from "../components/QuestionImageField";
import { Sparkles } from "lucide-react";
import {
  DEFAULT_QUESTION_IMAGE_PATH,
  normalizeQuestionImageForSave,
} from "../utils/questionImage";
import logo from "../assets/VDlogo.png";

// Material UI Icons
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DownloadIcon from "@mui/icons-material/Download";
import TimerIcon from "@mui/icons-material/Timer";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import LayersIcon from "@mui/icons-material/Layers";
import CloseIcon from "@mui/icons-material/Close";

const TEMPLATE_TEXT = `Set 1
Q1. What color is the sky on a sunny day?
A) Blue
B) Green
C) Red
D) Black
Answer: A
Q2. What do cows drink?
A) Water
B) Milk
C) Juice
D) Tea
Answer: A
Q3. What do you call a baby cat?
A) Kitten
B) Puppy
C) Cub
D) Bunny
Answer: A
Q4. What goes up but never comes down?
A) Age
B) Balloon
C) Bird
D) Rocket
Answer: A
Q5. What has hands but can't clap?
A) Clock
B) Monkey
C) Human
D) Statue
Answer: A
Q6. What color are bananas?
A) Yellow
B) Red
C) Blue
D) Green
Answer: A
Q7. What do bees make?
A) Honey
B) Butter
C) Sugar
D) Cake
Answer: A
Q8. How many legs does a dog have?
A) 4
B) 2
C) 3
D) 5
Answer: A
Q9. What is 2 + 2?
A) 4
B) 3
C) 5
D) 6
Answer: A
Q10. Which animal is known as man's best friend?
A) Dog
B) Cat
C) Fish
D) Bird
Answer: A`;


export const SAMPLE_TOPICS = [
  {
    "id": "powerbi",
    "name": "Power BI",
    "icon": "PBI",
    "badge": "BI & DAX",
    "desc": "Power Query, DAX measures, data modeling, relationships & visuals",
    "title": "Power BI Mastery Quiz",
    "questions": [
      {
        "text": "Which language is used for creating calculated columns and measures in Power BI?",
        "choices": [
          {
            "text": "M Query",
            "is_correct": false
          },
          {
            "text": "DAX",
            "is_correct": true
          },
          {
            "text": "SQL",
            "is_correct": false
          },
          {
            "text": "Python",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which tool inside Power BI Desktop is used to clean and transform raw data before loading?",
        "choices": [
          {
            "text": "DAX Studio",
            "is_correct": false
          },
          {
            "text": "Power Query Editor",
            "is_correct": true
          },
          {
            "text": "Model View",
            "is_correct": false
          },
          {
            "text": "Report Server",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the name of the functional language used behind the scenes in Power Query?",
        "choices": [
          {
            "text": "DAX",
            "is_correct": false
          },
          {
            "text": "M Language",
            "is_correct": true
          },
          {
            "text": "VBA",
            "is_correct": false
          },
          {
            "text": "T-SQL",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which schema design is considered best practice for Power BI data modeling?",
        "choices": [
          {
            "text": "Flat single table",
            "is_correct": false
          },
          {
            "text": "Star schema",
            "is_correct": true
          },
          {
            "text": "Circular schema",
            "is_correct": false
          },
          {
            "text": "Key-value pairs",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In Power BI, which DAX function changes the filter context of a calculation?",
        "choices": [
          {
            "text": "SUMX",
            "is_correct": false
          },
          {
            "text": "CALCULATE",
            "is_correct": true
          },
          {
            "text": "RELATED",
            "is_correct": false
          },
          {
            "text": "VALUES",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the most common relationship cardinality between a dimension table and a fact table in a star schema?",
        "choices": [
          {
            "text": "Many-to-Many",
            "is_correct": false
          },
          {
            "text": "One-to-Many",
            "is_correct": true
          },
          {
            "text": "One-to-One",
            "is_correct": false
          },
          {
            "text": "Many-to-Zero",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which storage mode queries the source database in real time without importing data into Power BI?",
        "choices": [
          {
            "text": "Import",
            "is_correct": false
          },
          {
            "text": "DirectQuery",
            "is_correct": true
          },
          {
            "text": "Live Snapshot",
            "is_correct": false
          },
          {
            "text": "Dual Cache",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Power BI feature restricts row-level data access for specific users?",
        "choices": [
          {
            "text": "Object-Level Filtering",
            "is_correct": false
          },
          {
            "text": "Row-Level Security (RLS)",
            "is_correct": true
          },
          {
            "text": "Workspace Locking",
            "is_correct": false
          },
          {
            "text": "Query Folding",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does 'Query Folding' mean in Power Query?",
        "choices": [
          {
            "text": "Compressing a PBIX file",
            "is_correct": false
          },
          {
            "text": "Translating transformation steps into native source queries",
            "is_correct": true
          },
          {
            "text": "Hiding unused columns",
            "is_correct": false
          },
          {
            "text": "Merging two workspaces",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which DAX function retrieves a value from a related table on the 'one' side of a relationship?",
        "choices": [
          {
            "text": "RELATED",
            "is_correct": true
          },
          {
            "text": "LOOKUPVALUE",
            "is_correct": false
          },
          {
            "text": "FILTER",
            "is_correct": false
          },
          {
            "text": "ALL",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the difference between a Measure and a Calculated Column in Power BI?",
        "choices": [
          {
            "text": "Measures are computed at refresh; columns at query time",
            "is_correct": false
          },
          {
            "text": "Measures are evaluated dynamically in filter context; columns are stored per row",
            "is_correct": true
          },
          {
            "text": "Measures only work with text",
            "is_correct": false
          },
          {
            "text": "There is no difference",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Power BI component is required to refresh on-premises data sources from the Power BI Service?",
        "choices": [
          {
            "text": "Power BI Mobile",
            "is_correct": false
          },
          {
            "text": "On-premises data gateway",
            "is_correct": true
          },
          {
            "text": "DAX Formatter",
            "is_correct": false
          },
          {
            "text": "Power Automate Connector",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which DAX function removes all filters from a specified table or column?",
        "choices": [
          {
            "text": "KEEPFILTERS",
            "is_correct": false
          },
          {
            "text": "ALL",
            "is_correct": true
          },
          {
            "text": "HASONEVALUE",
            "is_correct": false
          },
          {
            "text": "SELECTEDVALUE",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which visual in Power BI allows users to filter other visuals on the report page?",
        "choices": [
          {
            "text": "Card",
            "is_correct": false
          },
          {
            "text": "Slicer",
            "is_correct": true
          },
          {
            "text": "Gauge",
            "is_correct": false
          },
          {
            "text": "Treemap",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is a Power BI 'Dashboard' in the Power BI Service?",
        "choices": [
          {
            "text": "A multi-page PBIX report",
            "is_correct": false
          },
          {
            "text": "A single-canvas view pinning tiles from one or more reports",
            "is_correct": true
          },
          {
            "text": "A Power Query transformation pipeline",
            "is_correct": false
          },
          {
            "text": "A SQL database table",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which DAX iterator function evaluates an expression row by row over a table and sums the result?",
        "choices": [
          {
            "text": "SUM",
            "is_correct": false
          },
          {
            "text": "SUMX",
            "is_correct": true
          },
          {
            "text": "COUNTROWS",
            "is_correct": false
          },
          {
            "text": "TOTALYTD",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Power BI view lets you create and manage table relationships visually?",
        "choices": [
          {
            "text": "Report View",
            "is_correct": false
          },
          {
            "text": "Table View",
            "is_correct": false
          },
          {
            "text": "Model View",
            "is_correct": true
          },
          {
            "text": "Query View",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which time-intelligence DAX function calculates a year-to-date total?",
        "choices": [
          {
            "text": "SAMEPERIODLASTYEAR",
            "is_correct": false
          },
          {
            "text": "TOTALYTD",
            "is_correct": true
          },
          {
            "text": "DATEADD",
            "is_correct": false
          },
          {
            "text": "PREVIOUSMONTH",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What file extension is used for a standard Power BI Desktop report file?",
        "choices": [
          {
            "text": ".pbix",
            "is_correct": true
          },
          {
            "text": ".pbit",
            "is_correct": false
          },
          {
            "text": ".pbids",
            "is_correct": false
          },
          {
            "text": ".xlsx",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Power BI feature lets users see detailed records behind a data point on a separate report page?",
        "choices": [
          {
            "text": "Drillthrough",
            "is_correct": true
          },
          {
            "text": "Bookmark",
            "is_correct": false
          },
          {
            "text": "Q&A",
            "is_correct": false
          },
          {
            "text": "Sync Slicers",
            "is_correct": false
          }
        ]
      }
    ]
  },
  {
    "id": "data_analytics",
    "name": "Data Analytics",
    "icon": "DA",
    "badge": "Analytics",
    "desc": "Statistics, SQL, KPIs, data cleaning, EDA & visualization principles",
    "title": "Data Analytics Fundamentals",
    "questions": [
      {
        "text": "Which measure of central tendency is least affected by extreme outliers?",
        "choices": [
          {
            "text": "Mean",
            "is_correct": false
          },
          {
            "text": "Median",
            "is_correct": true
          },
          {
            "text": "Range",
            "is_correct": false
          },
          {
            "text": "Variance",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which SQL clause is used to filter aggregated groups after a GROUP BY?",
        "choices": [
          {
            "text": "WHERE",
            "is_correct": false
          },
          {
            "text": "HAVING",
            "is_correct": true
          },
          {
            "text": "ORDER BY",
            "is_correct": false
          },
          {
            "text": "DISTINCT",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does 'ETL' stand for in data engineering and analytics?",
        "choices": [
          {
            "text": "Extract, Transform, Load",
            "is_correct": true
          },
          {
            "text": "Evaluate, Test, Log",
            "is_correct": false
          },
          {
            "text": "Export, Track, Link",
            "is_correct": false
          },
          {
            "text": "Extract, Tune, List",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does a correlation coefficient (r) of -0.92 indicate?",
        "choices": [
          {
            "text": "A weak positive relationship",
            "is_correct": false
          },
          {
            "text": "No relationship",
            "is_correct": false
          },
          {
            "text": "A strong negative linear relationship",
            "is_correct": true
          },
          {
            "text": "A strong positive linear relationship",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which chart type is best suited for showing the distribution and outliers of a continuous variable?",
        "choices": [
          {
            "text": "Pie chart",
            "is_correct": false
          },
          {
            "text": "Box plot",
            "is_correct": true
          },
          {
            "text": "Radar chart",
            "is_correct": false
          },
          {
            "text": "Stacked area chart",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In SQL, which JOIN returns all rows from the left table and matching rows from the right table?",
        "choices": [
          {
            "text": "INNER JOIN",
            "is_correct": false
          },
          {
            "text": "LEFT JOIN",
            "is_correct": true
          },
          {
            "text": "RIGHT JOIN",
            "is_correct": false
          },
          {
            "text": "CROSS JOIN",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is 'Exploratory Data Analysis (EDA)' primarily used for?",
        "choices": [
          {
            "text": "Deploying production models",
            "is_correct": false
          },
          {
            "text": "Summarizing main characteristics, patterns, and anomalies in data",
            "is_correct": true
          },
          {
            "text": "Encrypting databases",
            "is_correct": false
          },
          {
            "text": "Writing front-end dashboards",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which metric measures the average squared deviation from the mean?",
        "choices": [
          {
            "text": "Median",
            "is_correct": false
          },
          {
            "text": "Interquartile Range",
            "is_correct": false
          },
          {
            "text": "Variance",
            "is_correct": true
          },
          {
            "text": "Mode",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does A/B testing help an analyst determine?",
        "choices": [
          {
            "text": "Database schema normalization",
            "is_correct": false
          },
          {
            "text": "Whether a variant performs statistically better than a control",
            "is_correct": true
          },
          {
            "text": "Missing value imputation",
            "is_correct": false
          },
          {
            "text": "Network latency",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which type of analytics answers the question 'Why did it happen?'",
        "choices": [
          {
            "text": "Descriptive analytics",
            "is_correct": false
          },
          {
            "text": "Diagnostic analytics",
            "is_correct": true
          },
          {
            "text": "Predictive analytics",
            "is_correct": false
          },
          {
            "text": "Prescriptive analytics",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In statistics, what is a p-value less than 0.05 typically interpreted as (at alpha = 0.05)?",
        "choices": [
          {
            "text": "Proof the null hypothesis is true",
            "is_correct": false
          },
          {
            "text": "Statistically significant evidence against the null hypothesis",
            "is_correct": true
          },
          {
            "text": "100% certainty of causation",
            "is_correct": false
          },
          {
            "text": "Data corruption",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which SQL window function assigns a unique sequential integer to rows without gaps?",
        "choices": [
          {
            "text": "RANK()",
            "is_correct": false
          },
          {
            "text": "DENSE_RANK()",
            "is_correct": false
          },
          {
            "text": "ROW_NUMBER()",
            "is_correct": true
          },
          {
            "text": "NTILE()",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is 'data normalization' in preprocessing?",
        "choices": [
          {
            "text": "Deleting all null rows",
            "is_correct": false
          },
          {
            "text": "Scaling numeric features to a standard range",
            "is_correct": true
          },
          {
            "text": "Converting tables into PDFs",
            "is_correct": false
          },
          {
            "text": "Adding duplicate records",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which chart is best for visualizing the relationship between two continuous numerical variables?",
        "choices": [
          {
            "text": "Scatter plot",
            "is_correct": true
          },
          {
            "text": "Pie chart",
            "is_correct": false
          },
          {
            "text": "Donut chart",
            "is_correct": false
          },
          {
            "text": "Funnel chart",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does 'cohort analysis' group users by?",
        "choices": [
          {
            "text": "Random sampling",
            "is_correct": false
          },
          {
            "text": "A shared characteristic or starting time period",
            "is_correct": true
          },
          {
            "text": "Alphabetical username",
            "is_correct": false
          },
          {
            "text": "Server IP address",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In the empirical rule for a normal distribution, roughly what percentage of data falls within 1 standard deviation of the mean?",
        "choices": [
          {
            "text": "50%",
            "is_correct": false
          },
          {
            "text": "68%",
            "is_correct": true
          },
          {
            "text": "95%",
            "is_correct": false
          },
          {
            "text": "99.7%",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is 'churn rate' in business analytics?",
        "choices": [
          {
            "text": "Percentage of customers who stop using a service over a period",
            "is_correct": true
          },
          {
            "text": "Average order value",
            "is_correct": false
          },
          {
            "text": "Total daily revenue",
            "is_correct": false
          },
          {
            "text": "Website page load time",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which type of bias occurs when only successful or surviving cases are analyzed?",
        "choices": [
          {
            "text": "Confirmation bias",
            "is_correct": false
          },
          {
            "text": "Survivorship bias",
            "is_correct": true
          },
          {
            "text": "Recall bias",
            "is_correct": false
          },
          {
            "text": "Anchor bias",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which SQL keyword removes duplicate rows from a SELECT result set?",
        "choices": [
          {
            "text": "UNIQUE",
            "is_correct": false
          },
          {
            "text": "DISTINCT",
            "is_correct": true
          },
          {
            "text": "GROUP",
            "is_correct": false
          },
          {
            "text": "FILTER",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does 'prescriptive analytics' recommend?",
        "choices": [
          {
            "text": "Historical summaries",
            "is_correct": false
          },
          {
            "text": "Root causes of past drops",
            "is_correct": false
          },
          {
            "text": "Optimal actions to achieve a desired outcome",
            "is_correct": true
          },
          {
            "text": "Database backups",
            "is_correct": false
          }
        ]
      }
    ]
  },
  {
    "id": "python",
    "name": "Python",
    "icon": "PY",
    "badge": "Programming",
    "desc": "Core syntax, data structures, OOP, pandas, functions & exceptions",
    "title": "Python Programming Challenge",
    "questions": [
      {
        "text": "Which Python data type is immutable?",
        "choices": [
          {
            "text": "list",
            "is_correct": false
          },
          {
            "text": "dict",
            "is_correct": false
          },
          {
            "text": "set",
            "is_correct": false
          },
          {
            "text": "tuple",
            "is_correct": true
          }
        ]
      },
      {
        "text": "What is the output of len({'a': 1, 'b': 2, 'a': 3}) in Python?",
        "choices": [
          {
            "text": "3",
            "is_correct": false
          },
          {
            "text": "2",
            "is_correct": true
          },
          {
            "text": "1",
            "is_correct": false
          },
          {
            "text": "TypeError",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which keyword is used to define a function in Python?",
        "choices": [
          {
            "text": "func",
            "is_correct": false
          },
          {
            "text": "define",
            "is_correct": false
          },
          {
            "text": "def",
            "is_correct": true
          },
          {
            "text": "lambda",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does the '// ' (double slash) operator perform in Python?",
        "choices": [
          {
            "text": "Modulo division",
            "is_correct": false
          },
          {
            "text": "Floor division",
            "is_correct": true
          },
          {
            "text": "Exponentiation",
            "is_correct": false
          },
          {
            "text": "Bitwise shift",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which method adds a single element to the end of a Python list?",
        "choices": [
          {
            "text": "extend()",
            "is_correct": false
          },
          {
            "text": "append()",
            "is_correct": true
          },
          {
            "text": "insert()",
            "is_correct": false
          },
          {
            "text": "push()",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the output of bool([]) in Python?",
        "choices": [
          {
            "text": "True",
            "is_correct": false
          },
          {
            "text": "False",
            "is_correct": true
          },
          {
            "text": "None",
            "is_correct": false
          },
          {
            "text": "Error",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which built-in Python library is used for working with JSON data?",
        "choices": [
          {
            "text": "csv",
            "is_correct": false
          },
          {
            "text": "json",
            "is_correct": true
          },
          {
            "text": "pickle",
            "is_correct": false
          },
          {
            "text": "marshal",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In Python, what does a 'list comprehension' provide?",
        "choices": [
          {
            "text": "A way to compress files",
            "is_correct": false
          },
          {
            "text": "A concise syntax to create lists from iterables",
            "is_correct": true
          },
          {
            "text": "A multi-threading lock",
            "is_correct": false
          },
          {
            "text": "A SQL query builder",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which keyword is used to handle exceptions in Python?",
        "choices": [
          {
            "text": "catch",
            "is_correct": false
          },
          {
            "text": "except",
            "is_correct": true
          },
          {
            "text": "error",
            "is_correct": false
          },
          {
            "text": "rescue",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the result of 'Python'[1:4]?",
        "choices": [
          {
            "text": "Pyt",
            "is_correct": false
          },
          {
            "text": "yth",
            "is_correct": true
          },
          {
            "text": "ytho",
            "is_correct": false
          },
          {
            "text": "tho",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Python library is most widely used for tabular DataFrame manipulation?",
        "choices": [
          {
            "text": "NumPy",
            "is_correct": false
          },
          {
            "text": "Pandas",
            "is_correct": true
          },
          {
            "text": "Matplotlib",
            "is_correct": false
          },
          {
            "text": "Flask",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does 'self' represent inside a Python class method?",
        "choices": [
          {
            "text": "The class definition itself",
            "is_correct": false
          },
          {
            "text": "The current instance of the class",
            "is_correct": true
          },
          {
            "text": "A global variable",
            "is_correct": false
          },
          {
            "text": "The parent module",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which data structure stores unique unordered elements in Python?",
        "choices": [
          {
            "text": "list",
            "is_correct": false
          },
          {
            "text": "tuple",
            "is_correct": false
          },
          {
            "text": "set",
            "is_correct": true
          },
          {
            "text": "string",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What does the 'with' statement ensure when opening files in Python?",
        "choices": [
          {
            "text": "Faster CPU execution",
            "is_correct": false
          },
          {
            "text": "Automatic resource cleanup (closing the file)",
            "is_correct": true
          },
          {
            "text": "Encrypted file storage",
            "is_correct": false
          },
          {
            "text": "Read-only permissions",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the output of 2 ** 3 ** 2 in Python?",
        "choices": [
          {
            "text": "64",
            "is_correct": false
          },
          {
            "text": "512",
            "is_correct": true
          },
          {
            "text": "12",
            "is_correct": false
          },
          {
            "text": "36",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which keyword creates a generator function in Python?",
        "choices": [
          {
            "text": "return",
            "is_correct": false
          },
          {
            "text": "yield",
            "is_correct": true
          },
          {
            "text": "async",
            "is_correct": false
          },
          {
            "text": "emit",
            "is_correct": false
          }
        ]
      },
      {
        "text": "How do you install a third-party Python package from PyPI?",
        "choices": [
          {
            "text": "python get package",
            "is_correct": false
          },
          {
            "text": "pip install package",
            "is_correct": true
          },
          {
            "text": "npm install package",
            "is_correct": false
          },
          {
            "text": "py add package",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which function returns both the index and value while iterating over a list?",
        "choices": [
          {
            "text": "zip()",
            "is_correct": false
          },
          {
            "text": "enumerate()",
            "is_correct": true
          },
          {
            "text": "range()",
            "is_correct": false
          },
          {
            "text": "map()",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the type of None in Python?",
        "choices": [
          {
            "text": "null",
            "is_correct": false
          },
          {
            "text": "NoneType",
            "is_correct": true
          },
          {
            "text": "void",
            "is_correct": false
          },
          {
            "text": "bool",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which Python standard library module provides regular expression matching?",
        "choices": [
          {
            "text": "regex",
            "is_correct": false
          },
          {
            "text": "re",
            "is_correct": true
          },
          {
            "text": "match",
            "is_correct": false
          },
          {
            "text": "str",
            "is_correct": false
          }
        ]
      }
    ]
  },
  {
    "id": "gk",
    "name": "General Knowledge (GK)",
    "icon": "GK",
    "badge": "Trivia",
    "desc": "World geography, science, history, landmarks, space & inventions",
    "title": "General Knowledge (GK) Grand Quiz",
    "questions": [
      {
        "text": "What is the capital city of Australia?",
        "choices": [
          {
            "text": "Sydney",
            "is_correct": false
          },
          {
            "text": "Canberra",
            "is_correct": true
          },
          {
            "text": "Melbourne",
            "is_correct": false
          },
          {
            "text": "Brisbane",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which planet in our solar system is known as the 'Red Planet'?",
        "choices": [
          {
            "text": "Venus",
            "is_correct": false
          },
          {
            "text": "Mars",
            "is_correct": true
          },
          {
            "text": "Jupiter",
            "is_correct": false
          },
          {
            "text": "Saturn",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Who painted the Mona Lisa?",
        "choices": [
          {
            "text": "Michelangelo",
            "is_correct": false
          },
          {
            "text": "Leonardo da Vinci",
            "is_correct": true
          },
          {
            "text": "Raphael",
            "is_correct": false
          },
          {
            "text": "Vincent van Gogh",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which is the largest ocean on Earth?",
        "choices": [
          {
            "text": "Atlantic Ocean",
            "is_correct": false
          },
          {
            "text": "Indian Ocean",
            "is_correct": false
          },
          {
            "text": "Pacific Ocean",
            "is_correct": true
          },
          {
            "text": "Arctic Ocean",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In which year did humans first land on the Moon during Apollo 11?",
        "choices": [
          {
            "text": "1965",
            "is_correct": false
          },
          {
            "text": "1969",
            "is_correct": true
          },
          {
            "text": "1972",
            "is_correct": false
          },
          {
            "text": "1975",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the chemical symbol for Gold?",
        "choices": [
          {
            "text": "Gd",
            "is_correct": false
          },
          {
            "text": "Ag",
            "is_correct": false
          },
          {
            "text": "Au",
            "is_correct": true
          },
          {
            "text": "Go",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which country is known as the 'Land of the Rising Sun'?",
        "choices": [
          {
            "text": "China",
            "is_correct": false
          },
          {
            "text": "South Korea",
            "is_correct": false
          },
          {
            "text": "Japan",
            "is_correct": true
          },
          {
            "text": "Thailand",
            "is_correct": false
          }
        ]
      },
      {
        "text": "How many continents are there on Earth?",
        "choices": [
          {
            "text": "5",
            "is_correct": false
          },
          {
            "text": "6",
            "is_correct": false
          },
          {
            "text": "7",
            "is_correct": true
          },
          {
            "text": "8",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Who invented the World Wide Web in 1989?",
        "choices": [
          {
            "text": "Alan Turing",
            "is_correct": false
          },
          {
            "text": "Tim Berners-Lee",
            "is_correct": true
          },
          {
            "text": "Vint Cerf",
            "is_correct": false
          },
          {
            "text": "Dennis Ritchie",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which gas makes up roughly 78% of Earth's atmosphere?",
        "choices": [
          {
            "text": "Oxygen",
            "is_correct": false
          },
          {
            "text": "Carbon Dioxide",
            "is_correct": false
          },
          {
            "text": "Nitrogen",
            "is_correct": true
          },
          {
            "text": "Argon",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Mount Everest is located in which mountain range?",
        "choices": [
          {
            "text": "Andes",
            "is_correct": false
          },
          {
            "text": "Alps",
            "is_correct": false
          },
          {
            "text": "Himalayas",
            "is_correct": true
          },
          {
            "text": "Rockies",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which is the smallest prime number?",
        "choices": [
          {
            "text": "0",
            "is_correct": false
          },
          {
            "text": "1",
            "is_correct": false
          },
          {
            "text": "2",
            "is_correct": true
          },
          {
            "text": "3",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What is the hardest naturally occurring mineral on Earth?",
        "choices": [
          {
            "text": "Quartz",
            "is_correct": false
          },
          {
            "text": "Topaz",
            "is_correct": false
          },
          {
            "text": "Diamond",
            "is_correct": true
          },
          {
            "text": "Corundum",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which organ in the human body produces insulin?",
        "choices": [
          {
            "text": "Liver",
            "is_correct": false
          },
          {
            "text": "Pancreas",
            "is_correct": true
          },
          {
            "text": "Kidney",
            "is_correct": false
          },
          {
            "text": "Spleen",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which country has the largest population in the world?",
        "choices": [
          {
            "text": "United States",
            "is_correct": false
          },
          {
            "text": "Indonesia",
            "is_correct": false
          },
          {
            "text": "India",
            "is_correct": true
          },
          {
            "text": "Brazil",
            "is_correct": false
          }
        ]
      },
      {
        "text": "What currency is used in Japan?",
        "choices": [
          {
            "text": "Won",
            "is_correct": false
          },
          {
            "text": "Yuan",
            "is_correct": false
          },
          {
            "text": "Yen",
            "is_correct": true
          },
          {
            "text": "Baht",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which famous scientist formulated the three laws of motion?",
        "choices": [
          {
            "text": "Albert Einstein",
            "is_correct": false
          },
          {
            "text": "Isaac Newton",
            "is_correct": true
          },
          {
            "text": "Galileo Galilei",
            "is_correct": false
          },
          {
            "text": "Nikola Tesla",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which is the longest river in South America?",
        "choices": [
          {
            "text": "Orinoco",
            "is_correct": false
          },
          {
            "text": "Amazon River",
            "is_correct": true
          },
          {
            "text": "Parana",
            "is_correct": false
          },
          {
            "text": "Rio Negro",
            "is_correct": false
          }
        ]
      },
      {
        "text": "Which instrument measures atmospheric pressure?",
        "choices": [
          {
            "text": "Thermometer",
            "is_correct": false
          },
          {
            "text": "Barometer",
            "is_correct": true
          },
          {
            "text": "Anemometer",
            "is_correct": false
          },
          {
            "text": "Hygrometer",
            "is_correct": false
          }
        ]
      },
      {
        "text": "In which city is the Eiffel Tower located?",
        "choices": [
          {
            "text": "Rome",
            "is_correct": false
          },
          {
            "text": "London",
            "is_correct": false
          },
          {
            "text": "Paris",
            "is_correct": true
          },
          {
            "text": "Berlin",
            "is_correct": false
          }
        ]
      }
    ]
  }
];

const empty = (text = "", is_correct = false) => ({ text, is_correct });

export default function CreateQuiz() {
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [defTimer, setDefTimer] = useState(20);
  const [timerInput, setTimerInput] = useState(20);
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);

  const loadTopicQuestions = (topic) => {
    setTitle((prev) => (prev.trim() ? prev : topic.title));
    setQuestions(
      topic.questions.map((q) => ({
        text: q.text,
        timer_seconds: defTimer,
        image: normalizeQuestionImageForSave(q.image),
        choices: q.choices.map((c) => ({ text: c.text, is_correct: c.is_correct })),
      }))
    );
    setShowTopicModal(false);
    showToast(`Loaded ${topic.questions.length} ${topic.name} sample questions!`);
  };

  const handleAiGenerated = ({
    title: generatedTitle,
    topic: generatedTopic,
    questions: generatedQuestions,
    replace,
  }) => {
    setTitle((prev) => (prev.trim() ? prev : generatedTitle || `${generatedTopic} Quiz`));
    setQuestions((prev) =>
      replace ? generatedQuestions : [...prev, ...generatedQuestions]
    );
    setShowAiModal(false);
    showToast(
      `Generated ${generatedQuestions.length} ${generatedTopic} question${
        generatedQuestions.length === 1 ? "" : "s"
      }!`
    );
  };


  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const applyTimer = (customVal) => {
    const v = Math.max(5, Math.min(300, Number(customVal !== undefined ? customVal : timerInput) || 20));
    setDefTimer(v);
    setTimerInput(v);
    setQuestions((prev) => prev.map((q) => ({ ...q, timer_seconds: v })));
    showToast(`Timer set to ${v}s for all questions`);
  };

  const addQ = () =>
    setQuestions((p) => [
      ...p,
      {
        text: "",
        timer_seconds: defTimer,
        image: DEFAULT_QUESTION_IMAGE_PATH,
        choices: [empty("", true), empty("", false), empty("", false), empty("", false)],
      },
    ]);

  const updQ = (i, v) => setQuestions((p) => p.map((q, idx) => (idx === i ? v : q)));
  const delQ = (i) => setQuestions((p) => p.filter((_, idx) => idx !== i));
  const setCorrect = (qi, ci) =>
    updQ(qi, {
      ...questions[qi],
      choices: questions[qi].choices.map((c, idx) => ({ ...c, is_correct: idx === ci })),
    });
  const updChoice = (qi, ci, text) =>
    updQ(qi, {
      ...questions[qi],
      choices: questions[qi].choices.map((c, idx) => (idx === ci ? { ...c, text } : c)),
    });
  const addChoice = (qi) =>
    updQ(qi, { ...questions[qi], choices: [...questions[qi].choices, empty()] });
  const delChoice = (qi, ci) =>
    updQ(qi, { ...questions[qi], choices: questions[qi].choices.filter((_, idx) => idx !== ci) });

  const loadSampleQuestions = () => {
    setTitle((prev) => prev || "Executive Leadership & Tech Trivia");
    setQuestions([
      {
        text: "What is the primary role of a corporate mission statement?",
        timer_seconds: defTimer,
        choices: [
          { text: "Define company purpose, core values and direction", is_correct: true },
          { text: "Outline individual daily employee schedules", is_correct: false },
          { text: "Calculate quarterly profit margins and payroll", is_correct: false },
          { text: "Report government annual tax compliance", is_correct: false },
        ],
      },
      {
        text: "Which cloud computing model delivers on-demand virtualized computing resources?",
        timer_seconds: defTimer,
        choices: [
          { text: "SaaS (Software as a Service)", is_correct: false },
          { text: "IaaS (Infrastructure as a Service)", is_correct: true },
          { text: "PaaS (Platform as a Service)", is_correct: false },
          { text: "FaaS (Function as a Service)", is_correct: false },
        ],
      },
      {
        text: "In modern agile frameworks, what is the recommended duration of a standard sprint?",
        timer_seconds: defTimer,
        choices: [
          { text: "6 to 8 months", is_correct: false },
          { text: "1 to 4 weeks", is_correct: true },
          { text: "24 to 48 hours", is_correct: false },
          { text: "1 calendar year", is_correct: false },
        ],
      },
      {
        text: "What does the abbreviation 'KPI' stand for in business operations?",
        timer_seconds: defTimer,
        choices: [
          { text: "Key Performance Indicator", is_correct: true },
          { text: "Knowledge Process Integration", is_correct: false },
          { text: "Kernel Protocol Interface", is_correct: false },
          { text: "Key Portfolio Index", is_correct: false },
        ],
      },
      {
        text: "Which security practice requires at least two independent authentication factors?",
        timer_seconds: defTimer,
        choices: [
          { text: "Single Sign-On (SSO)", is_correct: false },
          { text: "Multi-Factor Authentication (MFA)", is_correct: true },
          { text: "Public Key Encryption (PKE)", is_correct: false },
          { text: "Domain Name System Security (DNSSEC)", is_correct: false },
        ],
      },
    ]);
    showToast("5 Executive sample questions loaded");
  };

  const handlePdf = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await axios.post(apiUrl("api/quizsets/parse-pdf/"), form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data = res.data;
      const parsed = data.questions || [];
      if (!parsed.length) {
        showToast("No questions found in PDF", false);
        return;
      }
      setQuestions(
        parsed.map((q) => ({
          ...q,
          timer_seconds: defTimer,
          image: normalizeQuestionImageForSave(q.image),
        }))
      );
      if (data.title) setTitle(data.title);
      showToast(`PDF imported (${parsed.length} questions)`);
    } catch {
      showToast("Failed to import PDF", false);
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Quiz Template", 10, 15);
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(TEMPLATE_TEXT, 180);
    doc.text(lines, 10, 25);
    doc.save("quiz_template.pdf");
  };

  const save = async () => {
    if (!title.trim()) {
      showToast("Enter a quiz title", false);
      return;
    }
    if (!questions.length) {
      showToast("Add at least one question", false);
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        showToast(`Q${i + 1}: Enter question text`, false);
        return;
      }
      if (q.choices.length < 2) {
        showToast(`Q${i + 1}: Need at least 2 options`, false);
        return;
      }
      if (q.choices.some((c) => !c.text.trim())) {
        showToast(`Q${i + 1}: Fill all option texts`, false);
        return;
      }
      if (!q.choices.some((c) => c.is_correct)) {
        showToast(`Q${i + 1}: Select correct answer`, false);
        return;
      }
    }
    const token = localStorage.getItem("authToken");
    if (!token) {
      navigate("/admin-login");
      return;
    }
    setSaving(true);
    try {
      const normalizedQuestions = questions.map((q) => ({
        ...q,
        image: normalizeQuestionImageForSave(q.image),
      }));
      await axios.post(
        apiUrl("api/quizsets/"),
        { title: title.trim(), questions: normalizedQuestions },
        { headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" } }
      );
      showToast("Quiz set published successfully");
      setTitle("");
      setQuestions([]);
      setTimeout(() => navigate("/admin/library"), 1200);
    } catch (e) {
      if (e.response?.status === 401) {
        navigate("/admin-login");
        return;
      }
      showToast(e.response?.data?.error || "Save failed. Try again.", false);
    } finally {
      setSaving(false);
    }
  };

  const totalEstTime = questions.reduce((acc, q) => acc + (q.timer_seconds || defTimer), 0);

  return (
    <Page>
      {/* ─── Header ─── */}
      <Header logo={logo} title="Create Quiz">
        <div className="flex items-center gap-2">
          {/* Download Template */}
          <button
            type="button"
            onClick={downloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#0194B4] bg-white hover:bg-[#E6F7FA] text-[#01738D] rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Download PDF sample format"
          >
            <DownloadIcon sx={{ fontSize: 15 }} />
            <span className="hidden sm:inline">Template</span>
          </button>

          {/* PDF Upload */}
          <label className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold cursor-pointer transition-all shadow-sm active:scale-95">
            <CloudUploadIcon sx={{ fontSize: 15 }} className="text-[#ca8a04]" />
            <span className="hidden sm:inline">{uploading ? "Parsing PDF…" : "Import PDF"}</span>
            <input
              hidden
              type="file"
              accept="application/pdf"
              onChange={(e) => handlePdf(e.target.files && e.target.files[0])}
            />
          </label>

          {/* Quick Sample Button with Topic Selector */}
          <button
            type="button"
            onClick={() => setShowTopicModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#0194B4] bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] rounded-xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Choose a topic (Power BI, Data Analytics, Python, GK)"
          >
            <AutoAwesomeIcon sx={{ fontSize: 14 }} className="text-[#172B3A]" />
            <span className="hidden md:inline">Sample Set ▾</span>
          </button>

          {/* AI Question Generator */}
          <button
            type="button"
            data-testid="header-ai-generate-btn"
            onClick={() => setShowAiModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#0194B4] bg-[#0194B4] hover:bg-[#01738D] text-white rounded-xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
            title="Generate questions by topic with AI"
          >
            <Sparkles size={14} />
            <span className="hidden sm:inline">AI Generate</span>
          </button>

          {/* Save / Publish Button */}
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-[#F4BE38] hover:bg-[#0194B4] disabled:opacity-50 text-[#172B3A] border border-[#0194B4] rounded-xl text-xs font-extrabold transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <SaveIcon sx={{ fontSize: 15 }} />
            <span>{saving ? "Publishing…" : "Publish Quiz"}</span>
          </button>
        </div>
      </Header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[300] px-5 py-3 rounded-2xl shadow-xl text-xs font-bold text-white flex items-center gap-2 animate-bounce ${
            toast.ok ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.ok ? <CheckCircleIcon sx={{ fontSize: 16 }} /> : <HelpOutlineIcon sx={{ fontSize: 16 }} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 overflow-auto p-4 md:p-6 space-y-6">
        {/* Quiz Settings Bar */}
        <AnimatedSection delay={0.02} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 md:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono">
              QUIZ SETTINGS
            </span>
            <span className="text-[11px] font-mono font-bold text-[#ca8a04]">
              Est. Duration: {Math.ceil(totalEstTime / 60)} min ({totalEstTime}s total)
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Quiz Title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#ca8a04] rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E2E8F0] transition-all"
            />

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 whitespace-nowrap">Timer:</span>
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-[#E2E8F0]">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={timerInput}
                  onChange={(e) => setTimerInput(e.target.value)}
                  className="w-14 px-2 py-2 text-xs font-mono font-black text-center bg-transparent focus:outline-none text-slate-800"
                />
                <span className="text-xs text-slate-400 pr-2 select-none font-mono">s</span>
              </div>
              <button
                type="button"
                onClick={() => applyTimer()}
                className="qm-btn-teal px-4 min-h-[40px] text-xs font-semibold cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </AnimatedSection>

        {/* Question Cards Area */}
        {questions.length === 0 ? (
          /* Empty Questions Canvas */
          <AnimatedSection delay={0.08} className="bg-white border-2 border-dashed border-[#E2E8F0] rounded-3xl p-8 md:p-14 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#F7FAFC] border border-[#0194B4] flex items-center justify-center mx-auto shadow-sm">
              <AutoAwesomeIcon sx={{ fontSize: 30 }} className="text-[#0194B4]" />
            </div>
            <h3 className="text-base font-black text-slate-800">No questions added yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Start building your quiz by adding custom questions, choosing from sample topics, or importing from PDF.
            </p>

            <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
              <button
                type="button"
                data-testid="empty-ai-generate-btn"
                onClick={() => setShowAiModal(true)}
                className="flex items-center gap-2 px-5 min-h-[42px] rounded-xl border border-[#0194B4] bg-[#F4BE38] hover:bg-[#0194B4] hover:text-white text-[#172B3A] text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <Sparkles size={15} />
                <span>AI Generate Questions</span>
              </button>

              <button
                type="button"
                onClick={addQ}
                className="qm-btn-teal flex items-center gap-2 px-5 min-h-[42px] text-xs font-semibold cursor-pointer"
              >
                <AddIcon sx={{ fontSize: 18 }} />
                <span>+ Add Blank Question</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTopicModal(true)}
                className="qm-btn-teal flex items-center gap-2 px-5 min-h-[42px] text-xs font-semibold cursor-pointer"
              >
                <AutoAwesomeIcon sx={{ fontSize: 16 }} />
                <span>Choose Sample Topic...</span>
              </button>

              <label className="flex items-center gap-2 px-5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-extrabold cursor-pointer transition-all shadow-sm active:scale-95">
                <CloudUploadIcon sx={{ fontSize: 16 }} className="text-slate-500" />
                <span>Import from PDF</span>
                <input
                  hidden
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => handlePdf(e.target.files && e.target.files[0])}
                />
              </label>
            </div>

            {/* Quick Topic Chips */}
            <div className="mt-5 pt-4 border-t border-[#E2E8F0] max-w-lg mx-auto">
              <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2.5">
                Or pick a topic to auto-fill 20 questions:
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {SAMPLE_TOPICS.map((top) => (
                  <button
                    key={top.id}
                    type="button"
                    onClick={() => loadTopicQuestions(top)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F7FAFC] hover:bg-[#F4BE38] border border-[#0194B4] text-[#172B3A] rounded-xl text-xs font-extrabold transition-all shadow-xs hover:shadow-sm active:scale-95 cursor-pointer"
                  >
                    <span>{top.icon}</span>
                    <span>{top.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </AnimatedSection>
        ) : (
          /* Grid of Question Cards */
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {questions.map((q, qi) => {
                const choiceSymbols = ["▲", "◆", "●", "■", "★", "✦"];
                const badgeStyles = [
                  { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" }, // A: Blue
                  { bg: "#ecfeff", text: "#0e7490", border: "#a5f3fc" }, // B: Cyan
                  { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" }, // C: Green
                  { bg: "#faf5ff", text: "#7e22ce", border: "#e9d5ff" }, // D: Purple
                  { bg: "#fff7ed", text: "#01738D", border: "#fed7aa" }, // E: Orange
                  { bg: "#fdf2f8", text: "#be185d", border: "#fbcfe8" }, // F: Pink
                ];

                return (
                  <AnimatedCard
                    key={qi}
                    index={qi}
                    baseDelay={0.06}
                    hoverLift={false}
                    className="bg-white border border-slate-200 hover:border-[#0194B4] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] font-mono font-black text-xs shadow-sm">
                            Q{String(qi + 1).padStart(2, "0")}
                          </span>
                          <span className="text-xs font-bold text-slate-700">Question #{qi + 1}</span>
                        </div>

                        {/* Individual Timer & Delete */}
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                            <TimerIcon sx={{ fontSize: 13 }} className="text-slate-500" />
                            <select
                              value={q.timer_seconds || defTimer}
                              onChange={(e) =>
                                updQ(qi, { ...q, timer_seconds: Number(e.target.value) })
                              }
                              className="bg-transparent text-xs font-mono font-bold text-slate-700 outline-none cursor-pointer"
                            >
                              {[10, 15, 20, 25, 30, 45, 60, 90, 120].map((t) => (
                                <option key={t} value={t}>
                                  {t}s
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => delQ(qi)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete this question"
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
                          </button>
                        </div>
                      </div>

                      {/* Question Text Area */}
                      <div className="mb-4">
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">
                          Question Prompt
                        </label>
                        <textarea
                          rows={2}
                          value={q.text}
                          onChange={(e) => updQ(qi, { ...q, text: e.target.value })}
                          placeholder="e.g. Which metric represents the ratio of operating income to total revenue?"
                          className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#ca8a04] rounded-xl p-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E2E8F0] transition-all resize-none"
                        />
                      </div>

                      {/* Question Image (Upload or Default) */}
                      <div className="mb-4">
                        <QuestionImageField
                          image={q.image}
                          onChange={(nextImage) => updQ(qi, { ...q, image: nextImage })}
                          onError={(msg) => showToast(msg, false)}
                          inputId={`create-quiz-q-image-${qi}`}
                        />
                      </div>

                      {/* Options List */}
                      <div className="space-y-2 mb-3">
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                          Answer Options (Select the correct one)
                        </label>

                        {q.choices.map((c, ci) => {
                          const symbol = choiceSymbols[ci] || String(ci + 1);
                          const bStyle = badgeStyles[ci % badgeStyles.length];

                          return (
                            <div
                              key={ci}
                              className={`flex items-center gap-2 p-2 rounded-xl border transition-all ${
                                c.is_correct
                                  ? "bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-300"
                                  : "bg-slate-50/60 border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              {/* Option Symbol Badge */}
                              <div
                                style={{
                                  background: bStyle.bg,
                                  color: bStyle.text,
                                  border: `1px solid ${bStyle.border}`,
                                }}
                                className="w-7 h-7 rounded-lg font-mono font-black text-sm flex items-center justify-center flex-shrink-0"
                              >
                                {symbol}
                              </div>

                              {/* Option Input */}
                              <input
                                type="text"
                                value={c.text}
                                onChange={(e) => updChoice(qi, ci, e.target.value)}
                                placeholder={`Option ${ci + 1}...`}
                                className="flex-1 bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                              />

                              {/* Correct Answer Checkbox / Radio */}
                              <button
                                type="button"
                                onClick={() => setCorrect(qi, ci)}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex-shrink-0 ${
                                  c.is_correct
                                    ? "bg-emerald-600 text-white shadow-sm"
                                    : "bg-white border border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600"
                                }`}
                              >
                                {c.is_correct ? (
                                  <>
                                    <CheckCircleIcon sx={{ fontSize: 13 }} />
                                    <span>Correct</span>
                                  </>
                                ) : (
                                  <>
                                    <RadioButtonUncheckedIcon sx={{ fontSize: 13 }} />
                                    <span>Set Correct</span>
                                  </>
                                )}
                              </button>

                              {/* Remove Option if > 2 */}
                              {q.choices.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => delChoice(qi, ci)}
                                  className="text-slate-300 hover:text-rose-500 text-xs px-1"
                                  title="Remove option"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      {q.choices.length < 6 ? (
                        <button
                          type="button"
                          onClick={() => addChoice(qi)}
                          className="text-[11px] font-bold text-[#0194B4] hover:text-[#01738D] hover:underline flex items-center gap-1"
                        >
                          + Add Option {choiceSymbols[q.choices.length] || ""}
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">Max 6 options</span>
                      )}

                      <span className="text-[11px] text-slate-400 font-mono">
                        {q.choices.find((c) => c.is_correct)?.text
                          ? `Answer set`
                          : "Needs correct answer"}
                      </span>
                    </div>
                  </AnimatedCard>
                );
              })}
            </div>

            {/* Bottom Add Question Button */}
            <div className="pt-4 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={addQ}
                  className="flex items-center gap-2 px-5 py-3 bg-white border-2 border-dashed border-[#0194B4] hover:border-[#0194B4] hover:bg-[#E6F7FA] text-[#01738D] rounded-2xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  <AddIcon sx={{ fontSize: 18 }} />
                  <span>+ Add Another Question</span>
                </button>

                <button
                  type="button"
                  data-testid="bottom-ai-generate-btn"
                  onClick={() => setShowAiModal(true)}
                  className="flex items-center gap-2 px-5 py-3 bg-[#E6F7FA] hover:bg-[#0194B4] hover:text-white border border-[#0194B4] text-[#01738D] rounded-2xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  <Sparkles size={15} />
                  <span>AI Generate More</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-3 bg-[#F4BE38] hover:bg-[#0194B4] disabled:opacity-50 text-[#172B3A] border border-[#0194B4] rounded-2xl text-xs font-black transition-all shadow-lg active:scale-95"
                >
                  <SaveIcon sx={{ fontSize: 16 }} />
                  <span>{saving ? "Publishing Quiz..." : "Save & Publish Quiz"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      
      {/* ─── Topic Selector Modal ─── */}
      <AnimatePresence>
        {showTopicModal && (
          <AnimatedModal
            onBackdropClick={() => setShowTopicModal(false)}
            backdropClassName="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
            panelClassName="w-full max-w-2xl bg-white border-2 border-[#0194B4] rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#F4BE38] border-b border-[#0194B4] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AutoAwesomeIcon sx={{ fontSize: 20 }} className="text-[#0194B4]" />
                <div>
                  <h3 className="text-base font-black text-[#172B3A] tracking-tight">Select Sample Question Topic</h3>
                  <p className="text-xs text-[#01738D] font-semibold">Choose a curated topic to automatically populate 20 verified questions</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTopicModal(false)}
                className="w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#172B3A] flex items-center justify-center transition-all cursor-pointer shadow-xs"
              >
                <CloseIcon sx={{ fontSize: 18 }} />
              </button>
            </div>

            {/* Topics Grid */}
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto bg-[#F7FAFC]">
              {SAMPLE_TOPICS.map((topic) => (
                <div
                  key={topic.id}
                  onClick={() => loadTopicQuestions(topic)}
                  className="group relative p-4 bg-white hover:bg-[#E6F7FA] border-2 border-[#E2E8F0] hover:border-[#0194B4] rounded-2xl transition-all shadow-xs hover:shadow-md cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-[#F4BE38] text-[#172B3A] border border-[#0194B4]">{topic.icon}</span>
                        <h4 className="text-sm font-black text-[#172B3A] group-hover:text-[#01738D] transition-colors">
                          {topic.name}
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono font-bold bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] px-2 py-0.5 rounded-full">
                        {topic.badge}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium leading-relaxed mb-3">
                      {topic.desc}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <span className="text-[11px] font-mono text-[#ca8a04] font-bold">{topic.questions.length} Questions • 20s each</span>
                    <span className="text-xs font-black text-[#172B3A] group-hover:translate-x-1 transition-transform flex items-center gap-1">
                      Load Set →
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-white border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
              <span>All questions include verified answers & standard countdown timers.</span>
              <button
                type="button"
                onClick={() => setShowTopicModal(false)}
                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </AnimatedModal>
        )}
      </AnimatePresence>

      {showAiModal && (
        <AiGenerateQuizModal
          onClose={() => setShowAiModal(false)}
          onGenerated={handleAiGenerated}
          onAuthError={() => navigate("/admin-login")}
          defaultTimer={defTimer}
          hasExistingQuestions={questions.length > 0}
        />
      )}

      </main>
    </Page>
  );
}
